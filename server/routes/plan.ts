import { Router } from 'express';
import type { DB } from '../db.ts';
import { tx } from '../db.ts';
import type { EventHub } from '../events.ts';
import { requireParent } from '../auth.ts';
import { h, HttpError, int, isDate, str } from './util.ts';

const MEALS = ['breakfast', 'lunch', 'dinner'];

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function planRouter(db: DB, events: EventHub) {
  const r = Router();
  // Kinder dürfen Gerichte einplanen; verschieben, ändern und löschen nur Eltern
  const parent = requireParent(db);

  r.get('/', h((req, res) => {
    const { from, to } = req.query;
    if (!isDate(from) || !isDate(to)) throw new HttpError(400, 'from/to (YYYY-MM-DD) fehlen.');
    res.json(
      db
        .prepare(
          `SELECT p.*, r.title AS recipe_title, r.image_url, r.type AS recipe_type, r.servings AS recipe_servings
           FROM meal_plan p LEFT JOIN recipes r ON r.id = p.recipe_id
           WHERE p.date BETWEEN ? AND ? ORDER BY p.date, p.meal, p.sort, p.id`,
        )
        .all(from, to),
    );
  }));

  r.post('/', h((req, res) => {
    const b = req.body ?? {};
    if (!isDate(b.date)) throw new HttpError(400, 'Datum fehlt.');
    const meal = MEALS.includes(b.meal) ? b.meal : 'dinner';
    const recipeId = int(b.recipe_id);
    const title = str(b.title, 'title', { max: 200 });
    if (!recipeId && !title) throw new HttpError(400, 'Rezept oder Text angeben.');
    let servings = int(b.servings);
    if (!servings && recipeId) {
      servings = Number((db.prepare('SELECT servings FROM recipes WHERE id = ?').get(recipeId) as any)?.servings ?? 4);
    }
    const info = db
      .prepare('INSERT INTO meal_plan (date, meal, recipe_id, title, servings, sort) VALUES (?, ?, ?, ?, ?, ?)')
      .run(b.date, meal, recipeId, title || null, servings ?? 4, Date.now() % 1e9);
    events.broadcast('plan');
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  }));

  r.put('/:id', parent, h((req, res) => {
    const id = Number(req.params.id);
    const e = db.prepare('SELECT * FROM meal_plan WHERE id = ?').get(id) as any;
    if (!e) throw new HttpError(404, 'Eintrag nicht gefunden.');
    const b = req.body ?? {};
    db.prepare('UPDATE meal_plan SET date = ?, meal = ?, servings = ?, title = ? WHERE id = ?').run(
      isDate(b.date) ? b.date : e.date,
      MEALS.includes(b.meal) ? b.meal : e.meal,
      Math.max(1, int(b.servings) ?? e.servings),
      b.title !== undefined ? str(b.title, 'title', { max: 200 }) || null : e.title,
      id,
    );
    events.broadcast('plan');
    res.json({ ok: true });
  }));

  r.delete('/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM meal_plan WHERE id = ?').run(Number(req.params.id));
    events.broadcast('plan');
    res.json({ ok: true });
  }));

  // Woche kopieren: alle Einträge von 7 Tagen ab "from" nach "to" verschieben (Kopie)
  r.post('/copy-week', parent, h((req, res) => {
    const { from, to } = req.body ?? {};
    if (!isDate(from) || !isDate(to)) throw new HttpError(400, 'from/to fehlen.');
    const rows = db.prepare('SELECT * FROM meal_plan WHERE date BETWEEN ? AND ?').all(from, addDays(from, 6)) as any[];
    const diff = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    const ins = db.prepare('INSERT INTO meal_plan (date, meal, recipe_id, title, servings, sort) VALUES (?,?,?,?,?,?)');
    tx(db, () => rows.forEach((x) => ins.run(addDays(x.date, diff), x.meal, x.recipe_id, x.title, x.servings, x.sort)));
    events.broadcast('plan');
    res.json({ copied: rows.length });
  }));

  return r;
}
