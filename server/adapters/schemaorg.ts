/**
 * Import beliebiger Rezeptseiten über strukturierte Daten (schema.org/Recipe als JSON-LD).
 * Funktioniert u. a. mit Chefkoch, Lecker, Kitchen Stories und den meisten Food-Blogs.
 */
import { parseIngredientLine } from '../lib/units.ts';
import { parseTmSettings } from '../lib/thermomix.ts';
import type { ImportedRecipe, RecipeSourceAdapter } from './types.ts';

/** ISO-8601-Dauer (PT1H30M) → Minuten */
export function parseIsoDuration(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const m = v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (!m) return null;
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Math.round(Number(m[4] ?? 0) / 60);
  return total || null;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d)));
}

function clean(s: unknown): string {
  if (typeof s !== 'string') return '';
  return decodeEntities(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function isRecipe(node: any): boolean {
  const t = node?.['@type'];
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'));
}

function findRecipeNode(data: any): any | null {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data)) {
    for (const d of data) {
      const r = findRecipeNode(d);
      if (r) return r;
    }
    return null;
  }
  if (isRecipe(data)) return data;
  if (data['@graph']) return findRecipeNode(data['@graph']);
  if (data.mainEntity) return findRecipeNode(data.mainEntity);
  return null;
}

function parseServings(v: unknown): number {
  const arr = Array.isArray(v) ? v : [v];
  for (const x of arr) {
    const m = String(x ?? '').match(/\d+/);
    if (m) return Number(m[0]);
  }
  return 4;
}

function flattenInstructions(v: unknown): string[] {
  if (!v) return [];
  if (typeof v === 'string') {
    return clean(v)
      .split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(v)) return v.flatMap(flattenInstructions);
  if (typeof v === 'object') {
    const o = v as any;
    if (o['@type'] === 'HowToSection' || o.itemListElement) return flattenInstructions(o.itemListElement);
    if (o.text) return [clean(o.text)].filter(Boolean);
    if (o.name) return [clean(o.name)].filter(Boolean);
  }
  return [];
}

function imageUrl(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return imageUrl(v[0]);
  if (typeof v === 'object') return (v as any).url ?? null;
  return null;
}

export function extractRecipeFromHtml(html: string, url: string): ImportedRecipe {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let node: any = null;
  for (const s of scripts) {
    try {
      node = findRecipeNode(JSON.parse(s[1].trim()));
    } catch {
      continue;
    }
    if (node) break;
  }
  if (!node) {
    throw new Error('Auf dieser Seite wurden keine strukturierten Rezeptdaten gefunden.');
  }
  const host = new URL(url).hostname.replace(/^www\./, '');
  const ingredients = (Array.isArray(node.recipeIngredient) ? node.recipeIngredient : [])
    .map((l: unknown) => clean(l))
    .filter(Boolean)
    .map(parseIngredientLine);
  // Thermomix-Einstellungen im Text erkennen (Cookidoo, Zaubertopf, Familienkost …)
  const rawSteps = flattenInstructions(node.recipeInstructions);
  const tmSteps = rawSteps.map((text) => parseTmSettings(text) ?? { text });
  const isTm = tmSteps.filter((s) => 'tm_time_sec' in s || 'tm_speed' in s).length >= 1;
  return {
    title: clean(node.name) || 'Importiertes Rezept',
    type: isTm ? 'thermomix' : 'normal',
    description: clean(node.description),
    servings: parseServings(node.recipeYield),
    prep_minutes: parseIsoDuration(node.prepTime),
    total_minutes: parseIsoDuration(node.totalTime) ?? parseIsoDuration(node.cookTime),
    image_url: imageUrl(node.image),
    source_url: url,
    source_name: host,
    ingredients,
    steps: isTm ? tmSteps : rawSteps.map((text) => ({ text })),
  };
}

export const schemaOrgAdapter: RecipeSourceAdapter = {
  id: 'schema.org',
  label: 'Webseite (strukturierte Rezeptdaten)',
  canHandle: () => true,
  async importFromUrl(url) {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Essensplaner/0.1; Rezeptimport)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'de-DE,de;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Seite konnte nicht geladen werden (HTTP ${res.status}).`);
    const html = await res.text();
    return extractRecipeFromHtml(html, res.url || url.toString());
  },
};
