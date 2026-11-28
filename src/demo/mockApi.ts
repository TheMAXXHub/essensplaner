/**
 * Demo-Modus: ersetzt den Server durch eine Nachbildung im Browser.
 * Daten liegen im localStorage dieses Browsers. Kein Sync, kein Link-Import.
 */
import { DEFAULT_SHOPPING_CATEGORIES, guessCategory } from '../../server/lib/categorize';
import { exportCookidooText } from '../../server/lib/thermomix';
import { aggregate, formatAmount, nameKey, normalizeUnit, prettify, toBase } from '../../server/lib/units';
import { seedRecipes } from './seed';

const KEY = 'essensplaner.demo.v1';

type Row = Record<string, any>;
interface State {
  seq: number;
  users: Row[];
  categories: Row[];
  recipes: Row[];
  likes: { user_id: number; recipe_id: number }[];
  plan: Row[];
  lists: Row[];
  shopCats: Row[];
  items: Row[];
  learned: Record<string, number>;
}

let S: State;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    /* privater Modus: nur im Speicher */
  }
}

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(s: string, n: number) {
  const [y, m, d] = s.split('-').map(Number);
  const x = new Date(y, m - 1, d + n, 12);
  return iso(x);
}
function monday() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

function fresh(): State {
  const st: State = { seq: 1, users: [], categories: [], recipes: [], likes: [], plan: [], lists: [], shopCats: [], items: [], learned: {} };
  const id = () => st.seq++;
  [
    ['Mama', 'parent', '👩', '#B98B80'],
    ['Papa', 'parent', '👨‍🍳', '#B08458'],
    ['Großes Kind', 'child', '🦖', '#8E9B76'],
    ['Kleines Kind', 'child', '🦄', '#C47E57'],
  ].forEach(([name, role, avatar, color], i) => st.users.push({ id: id(), name, role, avatar, color, pin: '', sort: i }));
  ['Frühstück', 'Vorspeisen', 'Hauptgerichte', 'Abendessen', 'Kinder', 'Desserts', 'Geburtstag'].forEach((name, i) =>
    st.categories.push({ id: id(), name, sort: i }),
  );
  DEFAULT_SHOPPING_CATEGORIES.forEach((name, i) => st.shopCats.push({ id: id(), name, sort: i }));
  ['Aldi', 'Edeka', 'Netto', 'Rewe', 'Lidl', 'dm', 'Bäcker'].forEach((name, i) => st.lists.push({ id: id(), name, sort: i }));
  const catId = (n: string) => st.categories.find((c) => c.name === n)!.id;
  for (const r of seedRecipes) {
    const rid = id();
    st.recipes.push({
      ...r,
      id: rid,
      description: r.description ?? '',
      prep_minutes: r.prep_minutes ?? null,
      total_minutes: r.total_minutes ?? null,
      image_url: null,
      source_url: null,
      source_name: null,
      category_ids: r.categories.map(catId),
      ingredients: r.ingredients.map((x: any) => ({ note: '', unit: '', ...x })),
      steps: r.steps,
    });
    for (const who of r.likedBy ?? []) st.likes.push({ user_id: st.users[who].id, recipe_id: rid });
  }
  const mon = monday();
  const byTitle = (t: string) => st.recipes.find((r) => r.title === t)!;
  [
    [0, 'dinner', 'Spaghetti Bolognese'],
    [1, 'dinner', 'Knusprige Chicken Nuggets'],
    [2, 'breakfast', 'Pfannkuchen'],
    [3, 'dinner', 'Ofengemüse mit Feta'],
    [5, 'dinner', 'Milchreis'],
  ].forEach(([d, meal, t], i) => {
    const r = byTitle(t as string);
    st.plan.push({ id: id(), date: addDays(mon, d as number), meal, recipe_id: r.id, title: null, servings: r.servings, sort: i });
  });
  st.plan.push({ id: id(), date: addDays(mon, 6), meal: 'lunch', recipe_id: null, title: 'Essen bei Oma', servings: 4, sort: 9 });
  return st;
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignorieren */
  }
  return fresh();
}

export function resetDemo() {
  S = fresh();
  save();
}

class HttpErr extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}
const nid = () => S.seq++;
const bySort = (a: Row, b: Row) => a.sort - b.sort || a.id - b.id;
const maxSort = (rows: Row[]) => rows.reduce((m, r) => Math.max(m, r.sort), -1) + 1;
const num = (v: any) => (v === '' || v == null ? null : Number.isFinite(Number(String(v).replace(',', '.'))) ? Number(String(v).replace(',', '.')) : null);

function recipeOut(r: Row, full: boolean): Row {
  const like_user_ids = S.likes.filter((l) => l.recipe_id === r.id).map((l) => l.user_id);
  const base: Row = { ...r, category_ids: r.category_ids.filter((c: number) => S.categories.some((x) => x.id === c)), like_user_ids };
  if (full) return base;
  const { ingredients, steps, ...rest } = base;
  return rest;
}

function categoryFor(name: string): number | null {
  const learned = S.learned[nameKey(name)];
  if (learned && S.shopCats.some((c) => c.id === learned)) return learned;
  const guess = guessCategory(name);
  return (S.shopCats.find((c) => c.name === guess) ?? S.shopCats.find((c) => c.name === 'Sonstiges'))?.id ?? null;
}

function planIngredients(from: string, to: string) {
  const countable = new Set(['', 'Stk.', 'Zehe', 'Dose', 'Pck.', 'Bund', 'Becher', 'Glas', 'Scheibe']);
  const inputs: any[] = [];
  for (const e of S.plan.filter((p) => p.recipe_id && p.date >= from && p.date <= to)) {
    const r = S.recipes.find((x) => x.id === e.recipe_id);
    if (!r) continue;
    const f = (e.servings || r.servings) / (r.servings || 1);
    for (const i of r.ingredients) inputs.push({ name: i.name, amount: i.amount == null ? null : i.amount * f, unit: i.unit, source: r.title });
  }
  return aggregate(inputs).map((a) => ({
    ...a,
    quantities: a.quantities.map((q) => (q.amount != null && countable.has(q.unit) ? { ...q, amount: Math.ceil(q.amount - 1e-9) } : q)),
    category_id: categoryFor(a.name),
  }));
}

function insertItem(listId: number, it: { name: string; amount: number | null; unit: string; category_id?: number | null }, fromPlan: boolean) {
  const unit = normalizeUnit(it.unit);
  const existing = S.items.find(
    (x) => x.list_id === listId && !x.checked && nameKey(x.name) === nameKey(it.name) && toBase({ amount: 1, unit: x.unit }).unit === toBase({ amount: 1, unit }).unit,
  );
  if (existing && (existing.amount != null) === (it.amount != null)) {
    if (existing.amount != null && it.amount != null) {
      const sum = toBase({ amount: existing.amount, unit: existing.unit }).amount! + toBase({ amount: it.amount, unit }).amount!;
      const p = prettify({ amount: sum, unit: toBase({ amount: 1, unit }).unit });
      existing.amount = p.amount;
      existing.unit = p.unit;
    }
    return existing;
  }
  const row = {
    id: nid(), list_id: listId, category_id: it.category_id ?? categoryFor(it.name), name: it.name, amount: it.amount, unit,
    checked: 0, sort: maxSort(S.items.filter((x) => x.list_id === listId)), from_plan: fromPlan ? 1 : 0,
  };
  S.items.push(row);
  return row;
}

function namedCrud(rows: () => Row[], set: (r: Row[]) => void, seg: string[], method: string, body: any) {
  if (method === 'GET' && seg.length === 0) return [...rows()].sort(bySort);
  if (method === 'POST' && seg.length === 0) {
    const r = { id: nid(), name: String(body.name ?? '').trim(), sort: maxSort(rows()) };
    if (!r.name) throw new HttpErr(400, 'Bitte einen Namen eingeben.');
    set([...rows(), r]);
    return r;
  }
  if (method === 'PUT' && seg[0] === 'order') {
    (body.ids as number[]).forEach((id, i) => {
      const r = rows().find((x) => x.id === id);
      if (r) r.sort = i;
    });
    return { ok: true };
  }
  const id = Number(seg[0]);
  if (method === 'PUT') {
    const r = rows().find((x) => x.id === id);
    if (r) r.name = String(body.name ?? r.name);
    return { ok: true };
  }
  if (method === 'DELETE') {
    set(rows().filter((x) => x.id !== id));
    return { ok: true };
  }
  throw new HttpErr(404, 'Nicht gefunden');
}

function handle(method: string, path: string, q: URLSearchParams, body: any, userId: number | null): any {
  const seg = path.split('/').filter(Boolean);
  const [root, ...rest] = seg;
  const me = S.users.find((u) => u.id === userId);

  switch (root) {
    case 'access':
      return { ok: true, required: false };
    case 'users': {
      const pub = (u: Row) => ({ id: u.id, name: u.name, role: u.role, color: u.color, avatar: u.avatar, has_pin: !!u.pin, sort: u.sort });
      if (method === 'GET') return [...S.users].sort(bySort).map(pub);
      if (method === 'POST' && rest.length === 0) {
        const u = { id: nid(), name: body.name, role: body.role === 'child' ? 'child' : 'parent', color: body.color || '#B08458', avatar: body.avatar || '🙂', pin: body.pin || '', sort: maxSort(S.users) };
        S.users.push(u);
        return pub(u);
      }
      if (rest[1] === 'login') {
        const u = S.users.find((x) => x.id === Number(rest[0]));
        if (!u) throw new HttpErr(404, 'Profil nicht gefunden.');
        if (u.pin && String(body.pin) !== u.pin) throw new HttpErr(403, 'PIN falsch.');
        return pub(u);
      }
      if (method === 'PUT' && rest[0] === 'order') return namedCrud(() => S.users, (r) => (S.users = r), rest, method, body);
      const u = S.users.find((x) => x.id === Number(rest[0]));
      if (method === 'PUT' && u) {
        Object.assign(u, { name: body.name ?? u.name, role: body.role ?? u.role, color: body.color ?? u.color, avatar: body.avatar ?? u.avatar });
        if (body.pin === '' || body.pin === null) u.pin = '';
        else if (typeof body.pin === 'string') u.pin = body.pin;
        return pub(u);
      }
      if (method === 'DELETE') {
        S.users = S.users.filter((x) => x.id !== Number(rest[0]));
        S.likes = S.likes.filter((l) => l.user_id !== Number(rest[0]));
        return { ok: true };
      }
      break;
    }
    case 'recipe-categories': {
      const r = namedCrud(() => S.categories, (x) => (S.categories = x), rest, method, body);
      return r;
    }
    case 'recipes': {
      if (rest[0] === 'import') {
        throw new HttpErr(422, 'Der Import per Link geht nur in der richtigen App, nicht in dieser Demo.');
      }
      if (method === 'GET' && rest.length === 0) {
        return S.recipes.map((r) => recipeOut(r, false)).sort((a, b) => a.title.localeCompare(b.title, 'de'));
      }
      const id = Number(rest[0]);
      const r = S.recipes.find((x) => x.id === id);
      if (rest[1] === 'like') {
        if (!me) throw new HttpErr(400, 'Bitte zuerst ein Profil wählen.');
        const has = S.likes.some((l) => l.user_id === me.id && l.recipe_id === id);
        S.likes = has ? S.likes.filter((l) => !(l.user_id === me.id && l.recipe_id === id)) : [...S.likes, { user_id: me.id, recipe_id: id }];
        return { liked: !has };
      }
      if (rest[1] === 'cookidoo') {
        if (!r) throw new HttpErr(404, 'Rezept nicht gefunden.');
        return { __text: exportCookidooText(r as any, formatAmount) };
      }
      if (method === 'GET') {
        if (!r) throw new HttpErr(404, 'Rezept nicht gefunden.');
        return recipeOut(r, true);
      }
      if (method === 'POST' || method === 'PUT') {
        if (!String(body.title ?? '').trim()) throw new HttpErr(400, 'Bitte einen Titel eingeben.');
        const data = {
          title: String(body.title).trim(), description: body.description ?? '', type: body.type ?? 'normal',
          servings: Math.max(1, Number(body.servings) || 4), prep_minutes: num(body.prep_minutes), total_minutes: num(body.total_minutes),
          image_url: null, source_url: body.source_url ?? null, source_name: body.source_name ?? null,
          category_ids: (body.category_ids ?? []).map(Number),
          ingredients: (body.ingredients ?? []).filter((i: any) => String(i.name ?? '').trim()).map((i: any) => ({ amount: num(i.amount), unit: i.unit ?? '', name: i.name.trim(), note: i.note ?? '' })),
          steps: (body.steps ?? []).filter((s: any) => String(s.text ?? '').trim()),
        };
        if (method === 'POST') {
          const nr = { id: nid(), ...data };
          S.recipes.push(nr);
          return recipeOut(nr, true);
        }
        if (!r) throw new HttpErr(404, 'Rezept nicht gefunden.');
        Object.assign(r, data);
        return recipeOut(r, true);
      }
      if (method === 'DELETE') {
        S.recipes = S.recipes.filter((x) => x.id !== id);
        S.plan = S.plan.filter((p) => p.recipe_id !== id);
        S.likes = S.likes.filter((l) => l.recipe_id !== id);
        return { ok: true };
      }
      break;
    }
    case 'plan': {
      if (method === 'GET') {
        const from = q.get('from')!, to = q.get('to')!;
        return S.plan
          .filter((p) => p.date >= from && p.date <= to)
          .sort((a, b) => a.date.localeCompare(b.date) || a.sort - b.sort)
          .map((p) => {
            const r = S.recipes.find((x) => x.id === p.recipe_id);
            return { ...p, recipe_title: r?.title ?? null, image_url: null, recipe_type: r?.type ?? null, recipe_servings: r?.servings ?? null };
          });
      }
      if (rest[0] === 'copy-week') {
        const rows = S.plan.filter((p) => p.date >= body.from && p.date <= addDays(body.from, 6));
        const diff = Math.round((Date.parse(body.to) - Date.parse(body.from)) / 86400000);
        rows.forEach((p) => S.plan.push({ ...p, id: nid(), date: addDays(p.date, diff) }));
        return { copied: rows.length };
      }
      if (method === 'POST') {
        if (!body.recipe_id && !body.title) throw new HttpErr(400, 'Rezept oder Text angeben.');
        const r = S.recipes.find((x) => x.id === Number(body.recipe_id));
        const e = { id: nid(), date: body.date, meal: body.meal ?? 'dinner', recipe_id: r?.id ?? null, title: body.title || null, servings: Number(body.servings) || r?.servings || 4, sort: Date.now() % 1e9 };
        S.plan.push(e);
        return { id: e.id };
      }
      const e = S.plan.find((x) => x.id === Number(rest[0]));
      if (method === 'PUT' && e) {
        Object.assign(e, { date: body.date ?? e.date, meal: body.meal ?? e.meal, servings: Math.max(1, Number(body.servings) || e.servings) });
        return { ok: true };
      }
      if (method === 'DELETE') {
        S.plan = S.plan.filter((x) => x.id !== Number(rest[0]));
        return { ok: true };
      }
      break;
    }
    case 'shopping': {
      const [kind, ...r2] = rest;
      if (kind === 'lists') {
        if (r2[1] === 'clear-checked') {
          const before = S.items.length;
          S.items = S.items.filter((i) => !(i.list_id === Number(r2[0]) && i.checked));
          return { removed: before - S.items.length };
        }
        if (method === 'GET') return [...S.lists].sort(bySort).map((l) => ({ ...l, open_count: S.items.filter((i) => i.list_id === l.id && !i.checked).length }));
        const res = namedCrud(() => S.lists, (x) => (S.lists = x), r2, method, body);
        if (method === 'DELETE') S.items = S.items.filter((i) => S.lists.some((l) => l.id === i.list_id));
        return res;
      }
      if (kind === 'categories') return namedCrud(() => S.shopCats, (x) => (S.shopCats = x), r2, method, body);
      if (kind === 'from-plan') {
        if (method === 'GET') return planIngredients(q.get('from')!, q.get('to')!);
        let added = 0;
        for (const it of body.items ?? []) {
          insertItem(Number(body.list_id), { name: it.name, amount: num(it.amount), unit: it.unit ?? '', category_id: it.category_id ?? null }, true);
          added++;
        }
        return { added };
      }
      if (kind === 'items') {
        if (method === 'GET') {
          const list = Number(q.get('list'));
          return S.items.filter((i) => i.list_id === list).sort((a, b) => a.checked - b.checked || bySort(a, b));
        }
        if (method === 'POST') {
          if (!String(body.name ?? '').trim()) throw new HttpErr(400, 'Bitte einen Artikel eingeben.');
          return insertItem(Number(body.list_id), { name: body.name.trim(), amount: num(body.amount), unit: body.unit ?? '', category_id: body.category_id ?? null }, false);
        }
        if (method === 'PUT' && r2[0] === 'order') {
          (body.ids as number[]).forEach((id, i) => {
            const it = S.items.find((x) => x.id === id);
            if (!it) return;
            it.sort = i;
            if (body.category_id !== undefined) it.category_id = body.category_id;
          });
          return { ok: true };
        }
        const it = S.items.find((x) => x.id === Number(r2[0]));
        if (method === 'PUT' && it) {
          if (body.name !== undefined) it.name = body.name;
          if (body.amount !== undefined) it.amount = num(body.amount);
          if (body.unit !== undefined) it.unit = normalizeUnit(body.unit);
          if (body.checked !== undefined) it.checked = body.checked ? 1 : 0;
          if (body.list_id !== undefined) it.list_id = Number(body.list_id);
          if (body.category_id !== undefined) {
            it.category_id = body.category_id;
            if (body.category_id) S.learned[nameKey(it.name)] = body.category_id;
          }
          return it;
        }
        if (method === 'DELETE') {
          S.items = S.items.filter((x) => x.id !== Number(r2[0]));
          return { ok: true };
        }
      }
      break;
    }
  }
  throw new HttpErr(404, 'Nicht gefunden');
}

export function installMockApi() {
  S = load();
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, document.baseURI);
    const idx = url.pathname.indexOf('/api/');
    if (idx < 0) return realFetch(input as any, init);
    const path = url.pathname.slice(idx + 4);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const uid = Number((init?.headers as any)?.['x-user-id']) || null;
    try {
      const data = handle(method, path, url.searchParams, body, uid);
      if (method !== 'GET') save();
      if (data && typeof data === 'object' && '__text' in data) {
        return new Response(data.__text, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    } catch (e: any) {
      return new Response(JSON.stringify({ error: e.message }), { status: e.status ?? 500, headers: { 'content-type': 'application/json' } });
    }
  };
  // Keine Live-Updates in der Demo
  (window as any).EventSource = class {
    onmessage: any = null;
    close() {}
  };
}
