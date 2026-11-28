import { describe, expect, it } from 'vitest';
import { aggregate, formatAmount, parseAmount, parseIngredientLine } from '../server/lib/units.ts';
import { guessCategory } from '../server/lib/categorize.ts';
import { formatTmSettings, exportCookidooText } from '../server/lib/thermomix.ts';
import { extractRecipeFromHtml, parseIsoDuration } from '../server/adapters/schemaorg.ts';

describe('Mengen', () => {
  it('liest Zahlen und Brüche', () => {
    expect(parseAmount('1,5')).toBe(1.5);
    expect(parseAmount('1/2')).toBe(0.5);
    expect(parseAmount('1 1/2')).toBe(1.5);
    expect(parseAmount('½')).toBe(0.5);
    expect(parseAmount('2-3')).toBe(3);
  });

  it('zerlegt Zutatenzeilen', () => {
    expect(parseIngredientLine('200 g Mehl (Type 405)')).toEqual({ amount: 200, unit: 'g', name: 'Mehl', note: 'Type 405' });
    expect(parseIngredientLine('2 EL Olivenöl')).toMatchObject({ amount: 2, unit: 'EL', name: 'Olivenöl' });
    expect(parseIngredientLine('1 Zwiebel, gewürfelt')).toMatchObject({ amount: 1, unit: '', name: 'Zwiebel', note: 'gewürfelt' });
    expect(parseIngredientLine('Salz')).toMatchObject({ amount: null, unit: '', name: 'Salz' });
    expect(parseIngredientLine('1 Prise Salz')).toMatchObject({ amount: 1, unit: 'Prise', name: 'Salz' });
  });

  it('fasst gleiche Zutaten zusammen und rechnet um', () => {
    const res = aggregate([
      { name: 'Mehl', amount: 600, unit: 'g' },
      { name: 'mehl', amount: 0.5, unit: 'kg' },
      { name: 'Milch', amount: 200, unit: 'ml' },
      { name: 'Milch', amount: 1, unit: 'Becher' },
      { name: 'Salz', amount: null, unit: '' },
    ]);
    const mehl = res.find((r) => r.key === 'mehl')!;
    expect(mehl.quantities).toEqual([{ amount: 1.1, unit: 'kg' }]);
    const milch = res.find((r) => r.key === 'milch')!;
    expect(milch.quantities).toHaveLength(2);
    expect(res.find((r) => r.key === 'salz')!.quantities).toEqual([{ amount: null, unit: '' }]);
  });

  it('formatiert deutsch', () => {
    expect(formatAmount(1.5)).toBe('1½');
    expect(formatAmount(0.25)).toBe('¼');
    expect(formatAmount(2.4)).toBe('2,4');
    expect(formatAmount(250)).toBe('250');
  });
});

describe('Kategorien', () => {
  it('ordnet typische Zutaten zu', () => {
    expect(guessCategory('Zwiebeln')).toBe('Obst & Gemüse');
    expect(guessCategory('Paprikapulver, edelsüß')).toBe('Gewürze & Öle');
    expect(guessCategory('Eier')).toBe('Milch & Käse');
    expect(guessCategory('Spaghetti')).toBe('Nudeln, Reis & Getreide');
    expect(guessCategory('Weizenmehl')).toBe('Backen');
    expect(guessCategory('Irgendwas')).toBe('Sonstiges');
    expect(guessCategory('Ketchup')).toBe('Soßen');
    expect(guessCategory('Zahnpasta')).toBe('Hygiene');
    expect(guessCategory('Spülmittel')).toBe('Haushalt');
  });
});

describe('Thermomix', () => {
  it('formatiert Einstellungen im Cookidoo-Stil', () => {
    expect(formatTmSettings({ text: '', tm_time_sec: 180, tm_temp: '100', tm_speed: '1', tm_reverse: true })).toBe(
      '3 Min. / 100 °C / Linkslauf / Stufe 1',
    );
    expect(formatTmSettings({ text: '', tm_time_sec: 5, tm_speed: '5' })).toBe('5 Sek. / Stufe 5');
    expect(formatTmSettings({ text: '', tm_mode: 'Teig', tm_time_sec: 120 })).toBe('Teig / 2 Min.');
  });

  it('exportiert Text', () => {
    const txt = exportCookidooText(
      {
        title: 'Tomatensoße',
        servings: 4,
        ingredients: [{ amount: 1, unit: '', name: 'Zwiebel', note: 'halbiert' }],
        steps: [{ text: 'Zwiebel in den Mixtopf geben und zerkleinern.', tm_time_sec: 5, tm_speed: '5' }],
      },
      formatAmount,
    );
    expect(txt).toContain('1 Zwiebel, halbiert');
    expect(txt).toContain('1. Zwiebel in den Mixtopf geben und zerkleinern. 5 Sek. / Stufe 5');
  });
});

describe('schema.org-Import', () => {
  it('liest ISO-Dauern', () => {
    expect(parseIsoDuration('PT1H30M')).toBe(90);
    expect(parseIsoDuration('PT20M')).toBe(20);
  });

  it('findet Rezept in @graph', () => {
    const html = `<html><head><script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: 'x' },
        {
          '@type': 'Recipe',
          name: 'Pfannkuchen',
          recipeYield: '4 Portionen',
          totalTime: 'PT25M',
          image: ['https://example.org/a.jpg'],
          recipeIngredient: ['250 g Mehl', '3 Eier', '500 ml Milch', '1 Prise Salz'],
          recipeInstructions: [
            { '@type': 'HowToStep', text: 'Alles verrühren.' },
            { '@type': 'HowToStep', text: 'In der Pfanne ausbacken.' },
          ],
        },
      ],
    })}</script></head></html>`;
    const r = extractRecipeFromHtml(html, 'https://www.example.org/rezept');
    expect(r.title).toBe('Pfannkuchen');
    expect(r.servings).toBe(4);
    expect(r.total_minutes).toBe(25);
    expect(r.image_url).toBe('https://example.org/a.jpg');
    expect(r.source_name).toBe('example.org');
    expect(r.ingredients[2]).toMatchObject({ amount: 500, unit: 'ml', name: 'Milch' });
    expect(r.steps.map((s) => s.text)).toEqual(['Alles verrühren.', 'In der Pfanne ausbacken.']);
  });

  it('meldet fehlende Daten verständlich', () => {
    expect(() => extractRecipeFromHtml('<html></html>', 'https://x.de')).toThrow(/keine strukturierten Rezeptdaten/);
  });
});

describe('Kategorien Sonderfälle', () => {
  it('Öle vor Oliven', () => {
    expect(guessCategory('Olivenöl')).toBe('Gewürze & Öle');
    expect(guessCategory('Oliven, schwarz')).toBe('Konserven & Gläser');
  });
});

import { parseTmSettings } from '../server/lib/thermomix.ts';
describe('Thermomix-Einstellungen im Text', () => {
  it('erkennt Cookidoo-Schreibweise', () => {
    expect(parseTmSettings('Zwiebel in den Mixtopf geben, 5 Sek./Stufe 5 zerkleinern.')).toEqual({
      tm_time_sec: 5, tm_speed: '5', text: 'Zwiebel in den Mixtopf geben, zerkleinern.',
    });
    expect(parseTmSettings('Tomaten zugeben und 15 Min./100°C/Linkslauf/Stufe 1 garen.')).toMatchObject({
      tm_time_sec: 900, tm_temp: '100', tm_reverse: true, tm_speed: '1',
    });
    expect(parseTmSettings('20 Min./Varoma/Sanftrührstufe dampfgaren')).toMatchObject({ tm_temp: 'Varoma', tm_speed: 'Sanftrührstufe' });
    expect(parseTmSettings('Teig/2 Min. kneten')).toMatchObject({ tm_mode: 'Teig', tm_time_sec: 120 });
    expect(parseTmSettings('Alles gut verrühren.')).toBeNull();
  });
});
