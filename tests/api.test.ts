import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { openDb } from '../server/db.ts';
import { createApp } from '../server/app.ts';

let server: Server;
let base = '';
let parentId = 0;
let childId = 0;

async function call(method: string, path: string, body?: unknown, user?: number) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { 'x-user-id': String(user) } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data };
}

beforeAll(async () => {
  const { app } = createApp(openDb(':memory:'));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => server.close());

describe('API', () => {
  it('legt Profile an und prüft PIN', async () => {
    const p = await call('POST', '/users', { name: 'Papa', role: 'parent', pin: '1234', avatar: '👨' });
    expect(p.status).toBe(201);
    expect(p.data.has_pin).toBe(true);
    parentId = p.data.id;
    const c = await call('POST', '/users', { name: 'Kind', role: 'child' }, parentId);
    childId = c.data.id;
    expect((await call('POST', `/users/${parentId}/login`, { pin: '0000' })).status).toBe(403);
    expect((await call('POST', `/users/${parentId}/login`, { pin: '1234' })).status).toBe(200);
  });

  it('erlaubt Kindern liken, aber nicht löschen', async () => {
    const cats = (await call('GET', '/recipe-categories')).data;
    const r = await call(
      'POST',
      '/recipes',
      {
        title: 'Spaghetti Bolognese',
        type: 'thermomix',
        servings: 4,
        category_ids: [cats[0].id],
        ingredients: [
          { amount: 500, unit: 'g', name: 'Spaghetti' },
          { amount: 400, unit: 'g', name: 'Hackfleisch' },
          { amount: 1, unit: '', name: 'Zwiebel' },
        ],
        steps: [{ text: 'Zwiebel zerkleinern.', tm_time_sec: 5, tm_speed: '5' }],
      },
      parentId,
    );
    expect(r.status).toBe(201);
    expect(r.data.steps[0].tm_speed).toBe('5');
    const like = await call('POST', `/recipes/${r.data.id}/like`, {}, childId);
    expect(like.data.liked).toBe(true);
    expect((await call('DELETE', `/recipes/${r.data.id}`, undefined, childId)).status).toBe(403);
    const list = (await call('GET', '/recipes')).data;
    expect(list[0].like_user_ids).toEqual([childId]);
    const txt = await call('GET', `/recipes/${r.data.id}/cookidoo`);
    expect(txt.data).toContain('5 Sek. / Stufe 5');
  });

  it('erzeugt Einkaufsliste aus dem Wochenplan mit Portionen', async () => {
    const recipe = (await call('GET', '/recipes')).data[0];
    await call('POST', '/plan', { date: '2026-11-30', meal: 'dinner', recipe_id: recipe.id, servings: 8 });
    await call('POST', '/plan', { date: '2026-12-01', meal: 'lunch', title: 'Essen bei Oma' });
    const plan = (await call('GET', '/plan?from=2026-11-30&to=2026-12-06')).data;
    expect(plan).toHaveLength(2);

    const preview = (await call('GET', '/shopping/from-plan?from=2026-11-30&to=2026-12-06')).data;
    const spaghetti = preview.find((p: any) => p.key === 'spaghetti');
    expect(spaghetti.quantities).toEqual([{ amount: 1, unit: 'kg' }]);

    const lists = (await call('GET', '/shopping/lists')).data;
    expect(lists.map((l: any) => l.name)).toEqual(['Aldi', 'Edeka', 'Netto', 'Rewe', 'Lidl', 'dm', 'Bäcker']);
    const items = preview
      .filter((p: any) => p.key !== 'zwiebel') // Zwiebel ist noch im Haus
      .flatMap((p: any) => p.quantities.map((q: any) => ({ name: p.name, ...q, category_id: p.category_id })));
    const added = await call('POST', '/shopping/from-plan', { list_id: lists[0].id, items }, parentId);
    expect(added.data.added).toBe(2);
    // erneut hinzufügen → Mengen werden addiert, keine Duplikate
    await call('POST', '/shopping/from-plan', { list_id: lists[0].id, items }, parentId);
    const listItems = (await call('GET', `/shopping/items?list=${lists[0].id}`)).data;
    expect(listItems).toHaveLength(2);
    expect(listItems.find((i: any) => i.name === 'Spaghetti')).toMatchObject({ amount: 2, unit: 'kg' });
  });

  it('merkt sich verschobene Kategorien', async () => {
    const lists = (await call('GET', '/shopping/lists')).data;
    const cats = (await call('GET', '/shopping/categories')).data;
    const tk = cats.find((c: any) => c.name === 'Tiefkühl');
    const item = (await call('POST', '/shopping/items', { list_id: lists[1].id, name: 'Spinat', amount: 450, unit: 'g' }, parentId)).data;
    expect(cats.find((c: any) => c.id === item.category_id).name).toBe('Obst & Gemüse');
    await call('PUT', `/shopping/items/${item.id}`, { category_id: tk.id }, parentId);
    await call('DELETE', `/shopping/items/${item.id}`, undefined, parentId);
    const again = (await call('POST', '/shopping/items', { list_id: lists[1].id, name: 'spinat' }, parentId)).data;
    expect(again.category_id).toBe(tk.id);
  });

  it('Kinder dürfen einplanen, aber nichts ändern oder löschen', async () => {
    const recipe = (await call('GET', '/recipes')).data[0];
    const e = await call('POST', '/plan', { date: '2026-12-20', meal: 'dinner', recipe_id: recipe.id }, childId);
    expect(e.status).toBe(201);
    expect((await call('PUT', `/plan/${e.data.id}`, { meal: 'lunch' }, childId)).status).toBe(403);
    expect((await call('DELETE', `/plan/${e.data.id}`, undefined, childId)).status).toBe(403);
    expect((await call('DELETE', `/plan/${e.data.id}`, undefined, parentId)).status).toBe(200);
    const lists = (await call('GET', '/shopping/lists', undefined, childId)).data;
    expect((await call('POST', '/shopping/items', { list_id: lists[0].id, name: 'Chips' }, childId)).status).toBe(403);
  });

  it('kopiert eine Woche', async () => {
    const r = await call('POST', '/plan/copy-week', { from: '2026-11-30', to: '2026-12-07' }, parentId);
    expect(r.data.copied).toBe(2);
    expect((await call('GET', '/plan?from=2026-12-07&to=2026-12-13')).data).toHaveLength(2);
  });
});
