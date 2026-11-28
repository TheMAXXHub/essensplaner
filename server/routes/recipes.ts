import { Router } from 'express';
import type { DB } from '../db.ts';
import { reorder, tx } from '../db.ts';
import type { EventHub } from '../events.ts';
import { currentUser, requireParent } from '../auth.ts';
import { adapterFor } from '../adapters/index.ts';
import { exportCookidooText } from '../lib/thermomix.ts';
import { formatAmount } from '../lib/units.ts';
import { h, HttpError, idList, int, num, str } from './util.ts';

const TYPES = ['normal', 'thermomix', 'airfryer'];

export function loadRecipe(db: DB, id: number) {
  const r = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id) as any;
  if (!r) return null;
  return {
    ...r,
    category_ids: (db.prepare('SELECT category_id FROM recipe_category_links WHERE recipe_id = ?').all(id) as any[]).map(
      (x) => x.category_id,
    ),
    like_user_ids: (db.prepare('SELECT user_id FROM recipe_likes WHERE recipe_id = ?').all(id) as any[]).map((x) => x.user_id),
    ingredients: db.prepare('SELECT * FROM recipe_ingredients WHERE recipe_id = ? ORDER BY sort, id').all(id),
    steps: (db.prepare('SELECT * FROM recipe_steps WHERE recipe_id = ? ORDER BY sort, id').all(id) as any[]).map((s) => ({
      ...s,
      tm_reverse: !!s.tm_reverse,
      af_shake: !!s.af_shake,
    })),
  };
}

function saveRecipe(db: DB, body: any, userId: number | null, id?: number): number {
  const title = str(body.title, 'title', { required: true, max: 200 });
  const type = TYPES.includes(body.type) ? body.type : 'normal';
  const fields = [
    title,
    str(body.description, 'description', { max: 5000 }),
    type,
    Math.max(1, int(body.servings) ?? 4),
    int(body.prep_minutes),
    int(body.total_minutes),
    str(body.image_url, 'image_url', { max: 2000 }) || null,
    str(body.source_url, 'source_url', { max: 2000 }) || null,
    str(body.source_name, 'source_name', { max: 200 }) || null,
  ] as const;
  return tx(db, () => {
    let rid = id;
    if (rid) {
      db.prepare(
        `UPDATE recipes SET title=?, description=?, type=?, servings=?, prep_minutes=?, total_minutes=?, image_url=?,
         source_url=?, source_name=?, updated_at=datetime('now') WHERE id=?`,
      ).run(...fields, rid);
      db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run(rid);
      db.prepare('DELETE FROM recipe_steps WHERE recipe_id = ?').run(rid);
      db.prepare('DELETE FROM recipe_category_links WHERE recipe_id = ?').run(rid);
    } else {
      const info = db
        .prepare(
          `INSERT INTO recipes (title, description, type, servings, prep_minutes, total_minutes, image_url, source_url,
           source_name, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)`,
        )
        .run(...fields, userId);
      rid = Number(info.lastInsertRowid);
    }
    const insIng = db.prepare(
      'INSERT INTO recipe_ingredients (recipe_id, sort, amount, unit, name, note) VALUES (?,?,?,?,?,?)',
    );
    (Array.isArray(body.ingredients) ? body.ingredients : []).forEach((i: any, idx: number) => {
      const name = str(i?.name, 'ingredient.name', { max: 200 });
      if (!name) return;
      insIng.run(rid, idx, num(i.amount), str(i.unit, 'unit', { max: 30 }), name, str(i.note, 'note', { max: 200 }));
    });
    const insStep = db.prepare(
      `INSERT INTO recipe_steps (recipe_id, sort, text, tm_time_sec, tm_temp, tm_speed, tm_reverse, tm_mode,
       af_temp, af_time_min, af_shake) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    );
    (Array.isArray(body.steps) ? body.steps : []).forEach((s: any, idx: number) => {
      const text = str(s?.text, 'step.text', { max: 4000 });
      if (!text) return;
      insStep.run(
        rid!, idx, text,
        int(s.tm_time_sec), str(s.tm_temp, 'tm_temp', { max: 20 }) || null, str(s.tm_speed, 'tm_speed', { max: 30 }) || null,
        s.tm_reverse ? 1 : 0, str(s.tm_mode, 'tm_mode', { max: 40 }) || null,
        int(s.af_temp), int(s.af_time_min), s.af_shake ? 1 : 0,
      );
    });
    const insCat = db.prepare('INSERT OR IGNORE INTO recipe_category_links (recipe_id, category_id) VALUES (?, ?)');
    (Array.isArray(body.category_ids) ? body.category_ids : []).forEach((c: any) => {
      const cid = Number(c);
      if (db.prepare('SELECT 1 FROM recipe_categories WHERE id = ?').get(cid)) insCat.run(rid!, cid);
    });
    return rid!;
  });
}

export function recipesRouter(db: DB, events: EventHub) {
  const r = Router();
  const parent = requireParent(db);

  // Übersicht: ohne Schritte, aber mit Kategorien und Likes für Filter
  r.get('/', h((_req, res) => {
    const recipes = db
      .prepare(
        `SELECT id, title, description, type, servings, prep_minutes, total_minutes, image_url, source_name, created_at
         FROM recipes ORDER BY title COLLATE NOCASE`,
      )
      .all() as any[];
    const links = db.prepare('SELECT recipe_id, category_id FROM recipe_category_links').all() as any[];
    const likes = db.prepare('SELECT recipe_id, user_id FROM recipe_likes').all() as any[];
    const byId = new Map(recipes.map((x) => [x.id, { ...x, category_ids: [] as number[], like_user_ids: [] as number[] }]));
    for (const l of links) byId.get(l.recipe_id)?.category_ids.push(l.category_id);
    for (const l of likes) byId.get(l.recipe_id)?.like_user_ids.push(l.user_id);
    res.json([...byId.values()]);
  }));

  // Vorschau eines Imports per Link (wird erst beim Speichern angelegt)
  r.post('/import', h(async (req, res) => {
    const raw = str(req.body?.url, 'url', { required: true, max: 2000 });
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new HttpError(400, 'Bitte einen gültigen Link eingeben.');
    }
    if (!['http:', 'https:'].includes(url.protocol)) throw new HttpError(400, 'Nur http- und https-Links.');
    try {
      res.json(await adapterFor(url).importFromUrl(url));
    } catch (e: any) {
      throw new HttpError(422, e?.message ?? 'Import fehlgeschlagen.');
    }
  }));

  r.get('/:id', h((req, res) => {
    const rec = loadRecipe(db, Number(req.params.id));
    if (!rec) throw new HttpError(404, 'Rezept nicht gefunden.');
    res.json(rec);
  }));

  r.get('/:id/cookidoo', h((req, res) => {
    const rec = loadRecipe(db, Number(req.params.id));
    if (!rec) throw new HttpError(404, 'Rezept nicht gefunden.');
    res.type('text/plain; charset=utf-8').send(exportCookidooText(rec, formatAmount));
  }));

  r.post('/', parent, h((req, res) => {
    const id = saveRecipe(db, req.body ?? {}, currentUser(db, req)?.id ?? null);
    events.broadcast('recipes');
    res.status(201).json(loadRecipe(db, id));
  }));

  r.put('/:id', parent, h((req, res) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT 1 FROM recipes WHERE id = ?').get(id)) throw new HttpError(404, 'Rezept nicht gefunden.');
    saveRecipe(db, req.body ?? {}, null, id);
    events.broadcast('recipes');
    res.json(loadRecipe(db, id));
  }));

  r.delete('/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM recipes WHERE id = ?').run(Number(req.params.id));
    events.broadcast('recipes');
    events.broadcast('plan');
    res.json({ ok: true });
  }));

  // Like an/aus für das aktive Profil – dürfen auch Kinder
  r.post('/:id/like', h((req, res) => {
    const u = currentUser(db, req);
    if (!u) throw new HttpError(400, 'Bitte zuerst ein Profil wählen.');
    const rid = Number(req.params.id);
    const exists = db.prepare('SELECT 1 FROM recipe_likes WHERE user_id = ? AND recipe_id = ?').get(u.id, rid);
    if (exists) db.prepare('DELETE FROM recipe_likes WHERE user_id = ? AND recipe_id = ?').run(u.id, rid);
    else db.prepare('INSERT INTO recipe_likes (user_id, recipe_id) VALUES (?, ?)').run(u.id, rid);
    events.broadcast('recipes');
    res.json({ liked: !exists });
  }));

  return r;
}

export function recipeCategoriesRouter(db: DB, events: EventHub) {
  const r = Router();
  const parent = requireParent(db);
  r.get('/', h((_req, res) => {
    res.json(db.prepare('SELECT * FROM recipe_categories ORDER BY sort, id').all());
  }));
  r.post('/', parent, h((req, res) => {
    const m = (db.prepare('SELECT COALESCE(MAX(sort), -1) AS m FROM recipe_categories').get() as any).m;
    const info = db
      .prepare('INSERT INTO recipe_categories (name, sort) VALUES (?, ?)')
      .run(str(req.body?.name, 'name', { required: true, max: 60 }), Number(m) + 1);
    events.broadcast('categories');
    res.status(201).json(db.prepare('SELECT * FROM recipe_categories WHERE id = ?').get(info.lastInsertRowid));
  }));
  r.put('/order', parent, h((req, res) => {
    reorder(db, 'recipe_categories', idList(req.body?.ids));
    events.broadcast('categories');
    res.json({ ok: true });
  }));
  r.put('/:id', parent, h((req, res) => {
    db.prepare('UPDATE recipe_categories SET name = ? WHERE id = ?').run(
      str(req.body?.name, 'name', { required: true, max: 60 }),
      Number(req.params.id),
    );
    events.broadcast('categories');
    res.json({ ok: true });
  }));
  r.delete('/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM recipe_categories WHERE id = ?').run(Number(req.params.id));
    events.broadcast('categories');
    events.broadcast('recipes');
    res.json({ ok: true });
  }));
  return r;
}
