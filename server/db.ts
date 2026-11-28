import type { DatabaseSync as DatabaseSyncT } from 'node:sqlite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SHOPPING_CATEGORIES } from './lib/categorize.ts';

// node:sqlite per require laden, damit Vite/Vitest das Modul nicht umschreibt
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

export type DB = DatabaseSyncT;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'parent' CHECK (role IN ('parent','child')),
  color TEXT NOT NULL DEFAULT '#4f8a5b',
  avatar TEXT NOT NULL DEFAULT '🙂',
  pin_hash TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS recipe_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS recipes (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'normal' CHECK (type IN ('normal','thermomix','airfryer')),
  servings INTEGER NOT NULL DEFAULT 4,
  prep_minutes INTEGER,
  total_minutes INTEGER,
  image_url TEXT,
  source_url TEXT,
  source_name TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS recipe_category_links (
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES recipe_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, category_id)
);
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  sort INTEGER NOT NULL DEFAULT 0,
  amount REAL,
  unit TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS recipe_steps (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  sort INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  tm_time_sec INTEGER,
  tm_temp TEXT,
  tm_speed TEXT,
  tm_reverse INTEGER NOT NULL DEFAULT 0,
  tm_mode TEXT,
  af_temp INTEGER,
  af_time_min INTEGER,
  af_shake INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS recipe_likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, recipe_id)
);
CREATE TABLE IF NOT EXISTS meal_plan (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  meal TEXT NOT NULL CHECK (meal IN ('breakfast','lunch','dinner')),
  recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
  title TEXT,
  servings INTEGER NOT NULL DEFAULT 4,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS meal_plan_date ON meal_plan(date);
CREATE TABLE IF NOT EXISTS shopping_lists (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS shopping_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS shopping_items (
  id INTEGER PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES shopping_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  amount REAL,
  unit TEXT NOT NULL DEFAULT '',
  checked INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  from_plan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ingredient_categories (
  name_key TEXT PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES shopping_categories(id) ON DELETE CASCADE
);
`;

export function openDb(file: string): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  seed(db);
  return db;
}

function count(db: DB, table: string): number {
  return Number((db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as any).c);
}

/** Startdaten beim allerersten Start (Kategorien und Läden laut Konzept, Abschnitt 9/10). */
function seed(db: DB) {
  if (count(db, 'recipe_categories') === 0) {
    const ins = db.prepare('INSERT INTO recipe_categories (name, sort) VALUES (?, ?)');
    ['Frühstück', 'Vorspeisen', 'Hauptgerichte', 'Abendessen', 'Kinder', 'Desserts', 'Geburtstag'].forEach((n, i) => ins.run(n, i));
  }
  if (count(db, 'shopping_categories') === 0) {
    const ins = db.prepare('INSERT INTO shopping_categories (name, sort) VALUES (?, ?)');
    DEFAULT_SHOPPING_CATEGORIES.forEach((n, i) => ins.run(n, i));
  }
  if (count(db, 'shopping_lists') === 0) {
    const ins = db.prepare('INSERT INTO shopping_lists (name, sort) VALUES (?, ?)');
    ['Aldi', 'Edeka', 'Netto', 'Rewe', 'Lidl', 'dm', 'Bäcker'].forEach((n, i) => ins.run(n, i));
  }
}

/** Kleine Hilfe für Transaktionen */
export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** Sortierreihenfolge einer Tabelle anhand einer ID-Liste setzen */
export function reorder(db: DB, table: string, ids: number[]) {
  const stmt = db.prepare(`UPDATE ${table} SET sort = ? WHERE id = ?`);
  tx(db, () => ids.forEach((id, i) => stmt.run(i, id)));
}
