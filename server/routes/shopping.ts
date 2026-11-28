import { Router } from 'express';
import type { DB } from '../db.ts';
import { reorder, tx } from '../db.ts';
import type { EventHub } from '../events.ts';
import { requireParent } from '../auth.ts';
import { guessCategory } from '../lib/categorize.ts';
import { aggregate, nameKey, normalizeUnit, prettify, toBase, type AggregateInput } from '../lib/units.ts';
import { h, HttpError, idList, int, isDate, num, str } from './util.ts';

/** Kategorie für einen Artikel: gelernte Zuordnung → Stichwort → "Sonstiges" */
export function categoryFor(db: DB, name: string): number | null {
  const learned = db.prepare('SELECT category_id FROM ingredient_categories WHERE name_key = ?').get(nameKey(name)) as any;
  if (learned) return Number(learned.category_id);
  const guess = guessCategory(name);
  const row = (db.prepare('SELECT id FROM shopping_categories WHERE name = ?').get(guess) ??
    db.prepare("SELECT id FROM shopping_categories WHERE name = 'Sonstiges'").get()) as any;
  return row ? Number(row.id) : null;
}

/** Zutaten aller Rezepte im Zeitraum, auf die geplanten Portionen umgerechnet und zusammengefasst */
export function planIngredients(db: DB, from: string, to: string) {
  const entries = db
    .prepare(
      `SELECT p.servings, r.id AS rid, r.title, r.servings AS base FROM meal_plan p
       JOIN recipes r ON r.id = p.recipe_id WHERE p.date BETWEEN ? AND ?`,
    )
    .all(from, to) as any[];
  const ingStmt = db.prepare('SELECT amount, unit, name FROM recipe_ingredients WHERE recipe_id = ? ORDER BY sort');
  const inputs: AggregateInput[] = [];
  for (const e of entries) {
    const factor = (e.servings || e.base || 1) / (e.base || 1);
    for (const i of ingStmt.all(e.rid) as any[]) {
      inputs.push({ name: i.name, amount: i.amount == null ? null : i.amount * factor, unit: i.unit, source: e.title });
    }
  }
  // Stückzahlen (Eier, Dosen, Zehen …) auf ganze Einheiten aufrunden
  const countable = new Set(['', 'Stk.', 'Zehe', 'Dose', 'Pck.', 'Bund', 'Becher', 'Glas', 'Scheibe']);
  return aggregate(inputs).map((a) => ({
    ...a,
    quantities: a.quantities.map((q) =>
      q.amount != null && countable.has(q.unit) ? { ...q, amount: Math.ceil(q.amount - 1e-9) } : q,
    ),
    category_id: categoryFor(db, a.name),
  }));
}

export function shoppingRouter(db: DB, events: EventHub) {
  const r = Router();
  const parent = requireParent(db);
  const changed = () => events.broadcast('shopping');
  // Einkaufslisten ansehen dürfen alle, ändern nur Eltern
  r.use((req, res, next) => (req.method === 'GET' ? next() : parent(req, res, next)));

  // ---------- Listen (Läden) ----------
  r.get('/lists', h((_req, res) => {
    res.json(
      db
        .prepare(
          `SELECT l.*, (SELECT COUNT(*) FROM shopping_items i WHERE i.list_id = l.id AND i.checked = 0) AS open_count
           FROM shopping_lists l ORDER BY sort, id`,
        )
        .all(),
    );
  }));
  r.post('/lists', h((req, res) => {
    const m = (db.prepare('SELECT COALESCE(MAX(sort), -1) AS m FROM shopping_lists').get() as any).m;
    const info = db.prepare('INSERT INTO shopping_lists (name, sort) VALUES (?, ?)').run(
      str(req.body?.name, 'name', { required: true, max: 60 }), Number(m) + 1);
    changed();
    res.status(201).json(db.prepare('SELECT * FROM shopping_lists WHERE id = ?').get(info.lastInsertRowid));
  }));
  r.put('/lists/order', h((req, res) => {
    reorder(db, 'shopping_lists', idList(req.body?.ids));
    changed();
    res.json({ ok: true });
  }));
  r.put('/lists/:id', h((req, res) => {
    db.prepare('UPDATE shopping_lists SET name = ? WHERE id = ?').run(
      str(req.body?.name, 'name', { required: true, max: 60 }), Number(req.params.id));
    changed();
    res.json({ ok: true });
  }));
  r.delete('/lists/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM shopping_lists WHERE id = ?').run(Number(req.params.id));
    changed();
    res.json({ ok: true });
  }));
  r.post('/lists/:id/clear-checked', h((req, res) => {
    const info = db.prepare('DELETE FROM shopping_items WHERE list_id = ? AND checked = 1').run(Number(req.params.id));
    changed();
    res.json({ removed: Number(info.changes) });
  }));

  // ---------- Kategorien ----------
  r.get('/categories', h((_req, res) => {
    res.json(db.prepare('SELECT * FROM shopping_categories ORDER BY sort, id').all());
  }));
  r.post('/categories', h((req, res) => {
    const m = (db.prepare('SELECT COALESCE(MAX(sort), -1) AS m FROM shopping_categories').get() as any).m;
    const info = db.prepare('INSERT INTO shopping_categories (name, sort) VALUES (?, ?)').run(
      str(req.body?.name, 'name', { required: true, max: 60 }), Number(m) + 1);
    changed();
    res.status(201).json(db.prepare('SELECT * FROM shopping_categories WHERE id = ?').get(info.lastInsertRowid));
  }));
  r.put('/categories/order', h((req, res) => {
    reorder(db, 'shopping_categories', idList(req.body?.ids));
    changed();
    res.json({ ok: true });
  }));
  r.put('/categories/:id', h((req, res) => {
    db.prepare('UPDATE shopping_categories SET name = ? WHERE id = ?').run(
      str(req.body?.name, 'name', { required: true, max: 60 }), Number(req.params.id));
    changed();
    res.json({ ok: true });
  }));
  r.delete('/categories/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM shopping_categories WHERE id = ?').run(Number(req.params.id));
    changed();
    res.json({ ok: true });
  }));

  // ---------- Artikel ----------
  r.get('/items', h((req, res) => {
    const list = int(req.query.list);
    if (!list) throw new HttpError(400, 'list fehlt.');
    res.json(db.prepare('SELECT * FROM shopping_items WHERE list_id = ? ORDER BY checked, sort, id').all(list));
  }));

  const insertItem = (listId: number, it: { name: string; amount: number | null; unit: string; category_id?: number | null }, fromPlan: boolean) => {
    const unit = normalizeUnit(it.unit);
    // Gleicher offener Artikel mit gleicher (umrechenbarer) Einheit vorhanden? Dann Menge addieren.
    const existing = (db.prepare('SELECT * FROM shopping_items WHERE list_id = ? AND checked = 0').all(listId) as any[]).find(
      (x) => nameKey(x.name) === nameKey(it.name) && toBase({ amount: 1, unit: x.unit }).unit === toBase({ amount: 1, unit }).unit,
    );
    if (existing && (existing.amount != null) === (it.amount != null)) {
      if (existing.amount != null && it.amount != null) {
        const sum = toBase({ amount: existing.amount, unit: existing.unit }).amount! + toBase({ amount: it.amount, unit }).amount!;
        const p = prettify({ amount: sum, unit: toBase({ amount: 1, unit }).unit });
        db.prepare('UPDATE shopping_items SET amount = ?, unit = ? WHERE id = ?').run(p.amount, p.unit, existing.id);
      }
      return Number(existing.id);
    }
    const categoryId = it.category_id ?? categoryFor(db, it.name);
    const m = (db.prepare('SELECT COALESCE(MAX(sort), -1) AS m FROM shopping_items WHERE list_id = ?').get(listId) as any).m;
    const info = db
      .prepare('INSERT INTO shopping_items (list_id, category_id, name, amount, unit, sort, from_plan) VALUES (?,?,?,?,?,?,?)')
      .run(listId, categoryId, it.name, it.amount, unit, Number(m) + 1, fromPlan ? 1 : 0);
    return Number(info.lastInsertRowid);
  };

  r.post('/items', h((req, res) => {
    const b = req.body ?? {};
    const listId = int(b.list_id);
    if (!listId) throw new HttpError(400, 'list_id fehlt.');
    const id = insertItem(listId, {
      name: str(b.name, 'name', { required: true, max: 200 }),
      amount: num(b.amount),
      unit: str(b.unit, 'unit', { max: 30 }),
      category_id: int(b.category_id),
    }, false);
    changed();
    res.status(201).json(db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(id));
  }));

  r.put('/items/order', h((req, res) => {
    const ids = idList(req.body?.ids);
    const cat = req.body?.category_id === undefined ? undefined : int(req.body.category_id);
    tx(db, () => {
      const stmt = db.prepare('UPDATE shopping_items SET sort = ? WHERE id = ?');
      ids.forEach((id, i) => stmt.run(i, id));
      if (cat !== undefined) {
        const c = db.prepare('UPDATE shopping_items SET category_id = ? WHERE id = ?');
        ids.forEach((id) => c.run(cat, id));
      }
    });
    changed();
    res.json({ ok: true });
  }));

  r.put('/items/:id', h((req, res) => {
    const id = Number(req.params.id);
    const it = db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(id) as any;
    if (!it) throw new HttpError(404, 'Artikel nicht gefunden.');
    const b = req.body ?? {};
    const categoryId = b.category_id !== undefined ? int(b.category_id) : it.category_id;
    const name = b.name !== undefined ? str(b.name, 'name', { required: true, max: 200 }) : it.name;
    db.prepare('UPDATE shopping_items SET name=?, amount=?, unit=?, checked=?, category_id=?, list_id=? WHERE id=?').run(
      name,
      b.amount !== undefined ? num(b.amount) : it.amount,
      b.unit !== undefined ? normalizeUnit(str(b.unit, 'unit', { max: 30 })) : it.unit,
      b.checked !== undefined ? (b.checked ? 1 : 0) : it.checked,
      categoryId,
      b.list_id !== undefined ? int(b.list_id) ?? it.list_id : it.list_id,
      id,
    );
    // Manuelle Kategoriewahl merken, damit der Artikel künftig automatisch dort landet
    if (b.category_id !== undefined && categoryId) {
      db.prepare('INSERT OR REPLACE INTO ingredient_categories (name_key, category_id) VALUES (?, ?)').run(nameKey(name), categoryId);
    }
    changed();
    res.json(db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(id));
  }));

  r.delete('/items/:id', h((req, res) => {
    db.prepare('DELETE FROM shopping_items WHERE id = ?').run(Number(req.params.id));
    changed();
    res.json({ ok: true });
  }));

  // ---------- Aus Wochenplan ----------
  r.get('/from-plan', h((req, res) => {
    const { from, to } = req.query;
    if (!isDate(from) || !isDate(to)) throw new HttpError(400, 'from/to fehlen.');
    res.json(planIngredients(db, from, to));
  }));

  r.post('/from-plan', h((req, res) => {
    const b = req.body ?? {};
    const listId = int(b.list_id);
    if (!listId || !db.prepare('SELECT 1 FROM shopping_lists WHERE id = ?').get(listId)) throw new HttpError(400, 'Liste fehlt.');
    const items = Array.isArray(b.items) ? b.items : [];
    let added = 0;
    tx(db, () => {
      for (const it of items) {
        const name = str(it?.name, 'name', { max: 200 });
        if (!name) continue;
        insertItem(listId, { name, amount: num(it.amount), unit: str(it.unit, 'unit', { max: 30 }), category_id: int(it.category_id) }, true);
        added++;
      }
    });
    changed();
    res.json({ added });
  }));

  return r;
}
