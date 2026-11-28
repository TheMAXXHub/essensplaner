import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { DB } from './db.ts';
import { EventHub } from './events.ts';
import { accessGuard, accessLogin } from './auth.ts';
import { usersRouter } from './routes/users.ts';
import { recipeCategoriesRouter, recipesRouter } from './routes/recipes.ts';
import { planRouter } from './routes/plan.ts';
import { shoppingRouter } from './routes/shopping.ts';
import { HttpError } from './routes/util.ts';

export interface AppOptions {
  accessCode?: string;
  staticDir?: string;
}

export function createApp(db: DB, opts: AppOptions = {}) {
  const app = express();
  const events = new EventHub();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  const api = express.Router();
  api.all('/access', accessLogin(opts.accessCode));
  api.use(accessGuard(opts.accessCode));
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.get('/events', (_req, res) => events.add(res));
  api.use('/users', usersRouter(db, events));
  api.use('/recipes', recipesRouter(db, events));
  api.use('/recipe-categories', recipeCategoriesRouter(db, events));
  api.use('/plan', planRouter(db, events));
  api.use('/shopping', shoppingRouter(db, events));
  api.use((_req, res) => res.status(404).json({ error: 'Nicht gefunden' }));
  app.use('/api', api);

  if (opts.staticDir && fs.existsSync(opts.staticDir)) {
    const indexHtml = fs.readFileSync(path.join(opts.staticDir, 'index.html'), 'utf8');
    app.use(express.static(opts.staticDir, { index: false, maxAge: '1h' }));
    // Single-Page-App: alle anderen Pfade liefern index.html. Unter Home Assistant Ingress
    // setzt der Supervisor den Header X-Ingress-Path; daraus wird der <base>-Pfad.
    app.get('*', (req, res) => {
      const ingress = String(req.header('x-ingress-path') ?? '').replace(/[^A-Za-z0-9_\-/]/g, '');
      const base = `${ingress.replace(/\/$/, '')}/`;
      res.type('html').setHeader('Cache-Control', 'no-cache');
      res.send(indexHtml.replace('<base href="/" />', `<base href="${base}" />`));
    });
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Interner Fehler' });
  });

  return { app, events };
}
