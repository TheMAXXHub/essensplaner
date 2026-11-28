import { Router } from 'express';
import type { DB } from '../db.ts';
import { reorder } from '../db.ts';
import type { EventHub } from '../events.ts';
import { hashPin, requireParent, verifyPin } from '../auth.ts';
import { h, HttpError, idList, str } from './util.ts';

const publicUser = (u: any) => ({
  id: u.id,
  name: u.name,
  role: u.role,
  color: u.color,
  avatar: u.avatar,
  has_pin: !!u.pin_hash,
  sort: u.sort,
});

export function usersRouter(db: DB, events: EventHub) {
  const r = Router();
  const parent = requireParent(db);

  r.get('/', h((_req, res) => {
    res.json((db.prepare('SELECT * FROM users ORDER BY sort, id').all() as any[]).map(publicUser));
  }));

  r.post('/', parent, h((req, res) => {
    const b = req.body ?? {};
    const role = b.role === 'child' ? 'child' : 'parent';
    const pin = str(b.pin, 'pin', { max: 12 });
    const maxSort = (db.prepare('SELECT COALESCE(MAX(sort), -1) AS m FROM users').get() as any).m;
    const info = db
      .prepare('INSERT INTO users (name, role, color, avatar, pin_hash, sort) VALUES (?, ?, ?, ?, ?, ?)')
      .run(str(b.name, 'name', { required: true, max: 40 }), role, str(b.color, 'color') || '#B08458',
        str(b.avatar, 'avatar', { max: 8 }) || '🙂', pin ? hashPin(pin) : null, Number(maxSort) + 1);
    events.broadcast('users');
    res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)));
  }));

  r.put('/order', parent, h((req, res) => {
    reorder(db, 'users', idList(req.body?.ids));
    events.broadcast('users');
    res.json({ ok: true });
  }));

  r.put('/:id', parent, h((req, res) => {
    const id = Number(req.params.id);
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!u) throw new HttpError(404, 'Profil nicht gefunden.');
    const b = req.body ?? {};
    let pinHash = u.pin_hash;
    if (b.pin === '' || b.pin === null) pinHash = null;
    else if (typeof b.pin === 'string') pinHash = hashPin(b.pin.slice(0, 12));
    db.prepare('UPDATE users SET name = ?, role = ?, color = ?, avatar = ?, pin_hash = ? WHERE id = ?').run(
      str(b.name ?? u.name, 'name', { required: true, max: 40 }),
      (b.role ?? u.role) === 'child' ? 'child' : 'parent',
      str(b.color ?? u.color, 'color'),
      str(b.avatar ?? u.avatar, 'avatar', { max: 8 }),
      pinHash,
      id,
    );
    events.broadcast('users');
    res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)));
  }));

  r.delete('/:id', parent, h((req, res) => {
    db.prepare('DELETE FROM users WHERE id = ?').run(Number(req.params.id));
    events.broadcast('users');
    res.json({ ok: true });
  }));

  r.post('/:id/login', h((req, res) => {
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id)) as any;
    if (!u) throw new HttpError(404, 'Profil nicht gefunden.');
    if (u.pin_hash && !verifyPin(String(req.body?.pin ?? ''), u.pin_hash)) {
      throw new HttpError(403, 'PIN falsch.');
    }
    res.json(publicUser(u));
  }));

  return r;
}
