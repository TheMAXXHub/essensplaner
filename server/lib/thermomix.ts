/**
 * Darstellung von Thermomix-Schritten im Cookidoo-Stil und Text-Export.
 */

export interface TmStep {
  text: string;
  tm_time_sec?: number | null;
  tm_temp?: string | null; // "100", "Varoma", "120" ...
  tm_speed?: string | null; // "1", "5", "Sanftrührstufe", "Turbo"
  tm_reverse?: number | boolean | null;
  tm_mode?: string | null; // "Teig", "Turbo", "Anbraten", ...
}

export function formatDuration(sec: number): string {
  if (sec < 60) return `${sec} Sek.`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return mm ? `${h} Std. ${mm} Min.` : `${h} Std.`;
  }
  return s ? `${m} Min. ${s} Sek.` : `${m} Min.`;
}

/** z. B. "3 Min. / 100 °C / Linkslauf / Stufe 1" */
export function formatTmSettings(step: TmStep): string {
  const parts: string[] = [];
  if (step.tm_mode) parts.push(step.tm_mode);
  if (step.tm_time_sec) parts.push(formatDuration(step.tm_time_sec));
  if (step.tm_temp) parts.push(/^\d+$/.test(step.tm_temp) ? `${step.tm_temp} °C` : step.tm_temp);
  if (step.tm_reverse) parts.push('Linkslauf');
  if (step.tm_speed) parts.push(/^\d+(?:[.,]\d+)?$/.test(step.tm_speed) ? `Stufe ${step.tm_speed}` : step.tm_speed);
  return parts.join(' / ');
}

export interface ExportRecipe {
  title: string;
  servings: number;
  total_minutes?: number | null;
  prep_minutes?: number | null;
  ingredients: { amount: number | null; unit: string; name: string; note?: string }[];
  steps: TmStep[];
}

/** Text zum Übertragen in Cookidoo „Erstellte Rezepte“ */
export function exportCookidooText(r: ExportRecipe, fmt: (n: number | null) => string): string {
  const lines: string[] = [];
  lines.push(r.title);
  lines.push('');
  lines.push(`Portionen: ${r.servings}`);
  if (r.prep_minutes) lines.push(`Arbeitszeit: ${r.prep_minutes} Min.`);
  if (r.total_minutes) lines.push(`Gesamtzeit: ${r.total_minutes} Min.`);
  lines.push('');
  lines.push('ZUTATEN');
  for (const i of r.ingredients) {
    const q = [fmt(i.amount), i.unit].filter(Boolean).join(' ');
    lines.push(`${q ? q + ' ' : ''}${i.name}${i.note ? `, ${i.note}` : ''}`);
  }
  lines.push('');
  lines.push('ZUBEREITUNG');
  r.steps.forEach((s, idx) => {
    const set = formatTmSettings(s);
    lines.push(`${idx + 1}. ${s.text}${set ? ` ${set}` : ''}`);
  });
  return lines.join('\n');
}

const TOKEN =
  '(?:\\d+(?:[.,]\\d+)?\\s*(?:Sek\\.?|Sekunden|Min\\.?|Minuten|Std\\.?)|\\d+\\s*°\\s*C?|Varoma|Linkslauf|Sanftrührstufe|Stufe\\s*\\d+(?:[.,]\\d+)?|Teig(?:modus)?|Turbo)';
const SEGMENT = new RegExp(`${TOKEN}(?:\\s*/\\s*${TOKEN})+`, 'i');

/**
 * Erkennt Thermomix-Einstellungen im Fließtext, wie sie Cookidoo, Zaubertopf & Co. schreiben,
 * z. B. „… 3 Min./100°C/Linkslauf/Stufe 1 garen.“ Liefert die Felder und den Text ohne Einstellung.
 */
export function parseTmSettings(text: string): (Omit<TmStep, 'text'> & { text: string }) | null {
  const m = text.match(SEGMENT);
  if (!m) return null;
  const step: Omit<TmStep, 'text'> = {};
  let sec = 0;
  for (const raw of m[0].split('/').map((t) => t.trim())) {
    let x: RegExpMatchArray | null;
    if ((x = raw.match(/^(\d+(?:[.,]\d+)?)\s*(Sek|Min|Std)/i))) {
      const n = Number(x[1].replace(',', '.'));
      sec += x[2].toLowerCase().startsWith('sek') ? n : x[2].toLowerCase().startsWith('min') ? n * 60 : n * 3600;
    } else if ((x = raw.match(/^(\d+)\s*°/))) step.tm_temp = x[1];
    else if (/^varoma$/i.test(raw)) step.tm_temp = 'Varoma';
    else if (/^linkslauf$/i.test(raw)) step.tm_reverse = true;
    else if (/^sanftrührstufe$/i.test(raw)) step.tm_speed = 'Sanftrührstufe';
    else if ((x = raw.match(/^Stufe\s*(\d+(?:[.,]\d+)?)/i))) step.tm_speed = x[1].replace(',', '.');
    else if (/^teig/i.test(raw)) step.tm_mode = 'Teig';
    else if (/^turbo$/i.test(raw)) step.tm_mode = 'Turbo';
  }
  if (sec) step.tm_time_sec = Math.round(sec);
  const cleaned = text.replace(m[0], ' ').replace(/\s+([.,!])/g, '$1').replace(/\s+/g, ' ').trim();
  return { ...step, text: cleaned };
}
