/**
 * Mengen und Einheiten: Parsen, Normalisieren, Skalieren und Zusammenfassen.
 */

export interface Quantity {
  amount: number | null;
  unit: string;
}

/** Synonyme → kanonische Einheit */
const UNIT_ALIASES: Record<string, string> = {
  g: 'g', gr: 'g', gramm: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kilo: 'kg', kilogramm: 'kg',
  ml: 'ml', milliliter: 'ml',
  cl: 'cl',
  l: 'l', liter: 'l', ltr: 'l',
  el: 'EL', 'eßl': 'EL', essl: 'EL', esslöffel: 'EL', 'eßlöffel': 'EL', tbsp: 'EL',
  tl: 'TL', teelöffel: 'TL', tsp: 'TL',
  stk: 'Stk.', 'stk.': 'Stk.', stück: 'Stk.', stueck: 'Stk.',
  pck: 'Pck.', 'pck.': 'Pck.', pkg: 'Pck.', päckchen: 'Pck.', packung: 'Pck.', pk: 'Pck.',
  dose: 'Dose', dosen: 'Dose',
  bund: 'Bund',
  prise: 'Prise', prisen: 'Prise',
  zehe: 'Zehe', zehen: 'Zehe',
  becher: 'Becher',
  scheibe: 'Scheibe', scheiben: 'Scheibe',
  tasse: 'Tasse', tassen: 'Tasse',
  glas: 'Glas', gläser: 'Glas',
  msp: 'Msp.', 'msp.': 'Msp.',
  zweig: 'Zweig', zweige: 'Zweig',
  handvoll: 'Handvoll',
  'n. b.': 'n. B.', 'n.b.': 'n. B.', etwas: 'etwas',
};

export function normalizeUnit(unit: string | null | undefined): string {
  if (!unit) return '';
  const key = unit.trim().toLowerCase();
  return UNIT_ALIASES[key] ?? unit.trim();
}

/** Basiseinheit für umrechenbare Einheiten */
const BASE: Record<string, { base: string; factor: number }> = {
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  cl: { base: 'ml', factor: 10 },
  l: { base: 'ml', factor: 1000 },
};

export function toBase(q: Quantity): Quantity {
  const b = BASE[q.unit];
  if (!b || q.amount == null) return q;
  return { amount: q.amount * b.factor, unit: b.base };
}

/** Wandelt große Basiswerte wieder in lesbare Einheiten (1500 g → 1,5 kg) */
export function prettify(q: Quantity): Quantity {
  if (q.amount == null) return q;
  if (q.unit === 'g' && q.amount >= 1000) return { amount: q.amount / 1000, unit: 'kg' };
  if (q.unit === 'ml' && q.amount >= 1000) return { amount: q.amount / 1000, unit: 'l' };
  return q;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125,
};

/** Liest eine Zahl wie "1", "1,5", "1/2", "1 1/2", "½", "2-3" (nimmt den höheren Wert) */
export function parseAmount(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  for (const [ch, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (s.includes(ch)) {
      const rest = s.replace(ch, '').trim();
      const whole = rest ? parseAmount(rest) : 0;
      return (whole ?? 0) + val;
    }
  }
  const range = s.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (range) s = range[2];
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export interface ParsedIngredient {
  amount: number | null;
  unit: string;
  name: string;
  note: string;
}

const AMOUNT_RE = /^((?:\d+\s+)?\d+(?:[.,]\d+)?(?:\/\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?|[½⅓⅔¼¾⅛]|\d+\s*[½⅓⅔¼¾⅛])\s*/;

/** Zerlegt eine Zutatenzeile wie "200 g Mehl (Type 405)" in Menge, Einheit, Name, Notiz */
export function parseIngredientLine(line: string): ParsedIngredient {
  let rest = line.replace(/\s+/g, ' ').trim();
  let amount: number | null = null;
  let unit = '';
  const m = rest.match(AMOUNT_RE);
  if (m) {
    amount = parseAmount(m[1]);
    rest = rest.slice(m[0].length);
  }
  // Einheit direkt an Zahl ("200g") oder als eigenes Wort
  const unitMatch = rest.match(/^([A-Za-zÄÖÜäöüß.]+)\s+/);
  if (unitMatch) {
    const candidate = unitMatch[1].toLowerCase();
    if (UNIT_ALIASES[candidate] || UNIT_ALIASES[candidate.replace(/\.$/, '')]) {
      unit = normalizeUnit(UNIT_ALIASES[candidate] ? candidate : candidate.replace(/\.$/, ''));
      rest = rest.slice(unitMatch[0].length);
    }
  } else if (amount == null) {
    // "etwas Salz", "1 Prise" ohne Zahl
  }
  let note = '';
  const paren = rest.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (paren) {
    rest = paren[1];
    note = paren[2];
  } else {
    const comma = rest.indexOf(',');
    if (comma > 0) {
      note = rest.slice(comma + 1).trim();
      rest = rest.slice(0, comma);
    }
  }
  return { amount, unit, name: rest.trim(), note };
}

export function scale(amount: number | null, factor: number): number | null {
  if (amount == null) return null;
  return amount * factor;
}

/** Hübsche deutsche Zahl: 1.5 → "1,5", 0.333 → "⅓" */
export function formatAmount(amount: number | null): string {
  if (amount == null) return '';
  const fracs: [number, string][] = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1 / 3, '⅓'], [2 / 3, '⅔']];
  const whole = Math.floor(amount);
  const rest = amount - whole;
  if (amount < 10) {
    for (const [v, ch] of fracs) {
      if (Math.abs(rest - v) < 0.02) return whole ? `${whole}${ch}` : ch;
    }
  }
  const rounded = amount >= 100 ? Math.round(amount) : Math.round(amount * 100) / 100;
  return String(rounded).replace('.', ',');
}

/** Schlüssel zum Zusammenfassen gleicher Zutaten */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-zäöüß0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface AggregateInput {
  name: string;
  amount: number | null;
  unit: string;
  source?: string;
}

export interface AggregatedItem {
  key: string;
  name: string;
  /** eine oder mehrere Mengen, wenn Einheiten nicht umrechenbar sind */
  quantities: Quantity[];
  sources: string[];
}

/** Fasst gleiche Zutaten zusammen und rechnet g/kg sowie ml/l um */
export function aggregate(items: AggregateInput[]): AggregatedItem[] {
  const map = new Map<string, AggregatedItem>();
  for (const it of items) {
    const key = nameKey(it.name);
    if (!key) continue;
    let entry = map.get(key);
    if (!entry) {
      entry = { key, name: it.name.trim(), quantities: [], sources: [] };
      map.set(key, entry);
    }
    if (it.source && !entry.sources.includes(it.source)) entry.sources.push(it.source);
    const q = toBase({ amount: it.amount, unit: normalizeUnit(it.unit) });
    const same = entry.quantities.find((e) => e.unit === q.unit && (e.amount == null) === (q.amount == null));
    if (same) {
      if (same.amount != null && q.amount != null) same.amount += q.amount;
    } else {
      entry.quantities.push({ ...q });
    }
  }
  return [...map.values()].map((e) => ({
    ...e,
    quantities: e.quantities
      // reine Mengenlose Einträge weglassen, wenn es auch eine echte Menge gibt
      .filter((q, _i, arr) => q.amount != null || arr.every((x) => x.amount == null) || q.unit !== '')
      .map(prettify),
  }));
}
