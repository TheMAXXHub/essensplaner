import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.ts';
import { createApp } from './app.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(root, 'data'));
const port = Number(process.env.PORT ?? 3000);

// Home-Assistant-Add-on: Optionen stehen in /data/options.json
let haOptions: { access_code?: string } = {};
try {
  haOptions = JSON.parse(fs.readFileSync(path.join(dataDir, 'options.json'), 'utf8'));
} catch {
  /* kein Add-on-Betrieb */
}

const db = openDb(path.join(dataDir, 'essensplaner.db'));
const { app } = createApp(db, {
  accessCode: process.env.APP_ACCESS_CODE || haOptions.access_code || undefined,
  staticDir: path.join(root, 'dist'),
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Essensplaner läuft auf http://localhost:${port}  (Daten: ${dataDir})`);
});
