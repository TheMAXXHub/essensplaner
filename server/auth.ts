import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DB } from './db.ts';

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(8).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pin, salt, 32);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

function accessToken(code: string) {
  return crypto.createHash('sha256').update(`essensplaner:${code}`).digest('hex');
}

function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie ?? '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

/**
 * Optionaler Haushalts-Zugangscode (APP_ACCESS_CODE). Ist er gesetzt, braucht jedes Gerät
 * einmalig den Code; danach merkt sich der Browser ein Cookie.
 */
export function accessGuard(code: string | undefined) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!code) return next();
    if (req.path === '/access') return next();
    if (readCookie(req, 'ep_access') === accessToken(code)) return next();
    res.status(401).json({ error: 'access_code_required' });
  };
}

export function accessLogin(code: string | undefined) {
  return (req: Request, res: Response) => {
    if (!code) return res.json({ ok: true, required: false });
    if (req.method === 'GET') {
      return res.json({ ok: readCookie(req, 'ep_access') === accessToken(code), required: true });
    }
    if (req.body?.code !== code) return res.status(403).json({ error: 'Falscher Zugangscode' });
    res.setHeader(
      'Set-Cookie',
      `ep_access=${accessToken(code)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`,
    );
    res.json({ ok: true, required: true });
  };
}

export interface CurrentUser {
  id: number;
  role: 'parent' | 'child';
}

/**
 * Das aktive Profil kommt per Header "x-user-id" vom Client. Das ist bewusst einfach
 * (Familienbetrieb im Heimnetz) und ersetzt keinen echten Login.
 */
export function currentUser(db: DB, req: Request): CurrentUser | null {
  const id = Number(req.header('x-user-id'));
  if (!id) return null;
  const u = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id) as any;
  return u ? { id: Number(u.id), role: u.role } : null;
}

/** Erlaubt die Aktion nur für Eltern. Solange noch kein Profil existiert, ist alles erlaubt. */
export function requireParent(db: DB) {
  return (req: Request, res: Response, next: NextFunction) => {
    const anyUser = db.prepare('SELECT 1 FROM users LIMIT 1').get();
    if (!anyUser) return next();
    const u = currentUser(db, req);
    if (u?.role === 'parent') return next();
    res.status(403).json({ error: 'Nur Eltern dürfen das ändern.' });
  };
}
