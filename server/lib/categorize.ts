/**
 * Automatische Zuordnung von Zutaten zu Einkaufskategorien über Stichwörter.
 * Die Namen müssen zu den Standardkategorien in db.ts passen.
 */

export const DEFAULT_SHOPPING_CATEGORIES = [
  'Obst & Gemüse',
  'Brot & Backwaren',
  'Milch & Käse',
  'Fleisch & Fisch',
  'Nudeln, Reis & Getreide',
  'Backen',
  'Gewürze & Öle',
  'Soßen',
  'Konserven & Gläser',
  'Tiefkühl',
  'Getränke',
  'Süßes & Snacks',
  'Hygiene',
  'Haushalt',
  'Sonstiges',
] as const;

const KEYWORDS: Record<string, string[]> = {
  'Obst & Gemüse': [
    'apfel', 'äpfel', 'banane', 'birne', 'zitrone', 'limette', 'orange', 'beere', 'traube', 'kiwi', 'mango', 'ananas',
    'tomate', 'gurke', 'paprika', 'zwiebel', 'knoblauch', 'kartoffel', 'möhre', 'karotte', 'salat', 'spinat',
    'brokkoli', 'blumenkohl', 'zucchini', 'aubergine', 'lauch', 'porree', 'sellerie', 'pilz', 'champignon',
    'kürbis', 'ingwer', 'petersilie', 'schnittlauch', 'basilikum', 'koriander', 'dill', 'avocado', 'rucola',
    'kohl', 'radieschen', 'frühlingszwiebel', 'schalotte', 'mais', 'erbsen', 'bohnen', 'süßkartoffel', 'rote bete',
  ],
  'Brot & Backwaren': ['paniermehl', 'semmelbrösel', 'brot', 'brötchen', 'toast', 'baguette', 'wrap', 'tortilla', 'brezel', 'croissant', 'semmel'],
  'Milch & Käse': [
    'milch', 'sahne', 'schmand', 'quark', 'joghurt', 'butter', 'käse', 'mozzarella', 'parmesan', 'feta', 'gouda',
    'frischkäse', 'crème fraîche', 'creme fraiche', 'ei', 'eier', 'mascarpone', 'ricotta', 'buttermilch', 'margarine',
  ],
  'Fleisch & Fisch': [
    'hähnchen', 'huhn', 'hühner', 'pute', 'rind', 'schwein', 'hack', 'speck', 'schinken', 'wurst', 'salami',
    'lachs', 'thunfisch', 'fisch', 'garnele', 'shrimp', 'fleisch', 'filet', 'schnitzel', 'bacon', 'chorizo', 'lamm',
  ],
  'Nudeln, Reis & Getreide': [
    'nudel', 'spaghetti', 'penne', 'fusilli', 'lasagne', 'reis', 'couscous', 'bulgur', 'quinoa', 'haferflocken',
    'linsen', 'müsli', 'gnocchi', 'tortellini',
  ],
  Backen: ['mehl', 'zucker', 'hefe', 'backpulver', 'vanille', 'puderzucker', 'stärke', 'speisestärke', 'kakao', 'natron', 'gelatine'],
  'Gewürze & Öle': [
    'olivenöl', 'rapsöl', 'sonnenblumenöl', 'salz', 'pfeffer', 'öl', 'essig', 'paprikapulver', 'curry', 'zimt', 'muskat', 'oregano', 'thymian', 'rosmarin',
    'chili', 'kreuzkümmel', 'kümmel', 'brühe', 'gewürz', 'honig', 'lorbeer', 'majoran',
  ],
  Soßen: [
    'soße', 'sosse', 'sauce', 'ketchup', 'mayonnaise', 'mayo', 'senf', 'sojasauce', 'sojasoße', 'pesto', 'dressing',
    'remoulade', 'barbecue', 'bbq', 'worcester', 'tabasco', 'sriracha', 'hollandaise', 'aioli',
  ],
  'Konserven & Gläser': ['dose', 'passierte', 'tomatenmark', 'kokosmilch', 'kichererbsen', 'mais', 'oliven', 'marmelade'],
  Tiefkühl: ['tk', 'tiefkühl', 'gefroren', 'eis', 'pommes'],
  Getränke: ['wasser', 'saft', 'wein', 'bier', 'limo', 'cola', 'kaffee', 'tee'],
  'Süßes & Snacks': ['schokolade', 'chips', 'kekse', 'gummibär', 'nüsse', 'mandeln', 'haselnüsse', 'walnüsse', 'rosinen'],
  Hygiene: [
    'toilettenpapier', 'shampoo', 'zahnpasta', 'zahnbürste', 'duschgel', 'deo', 'seife', 'windel', 'taschentücher',
    'creme', 'sonnencreme', 'rasier', 'wattepads', 'pflaster',
  ],
  Haushalt: [
    'spülmittel', 'spültabs', 'küchenrolle', 'alufolie', 'frischhaltefolie', 'backpapier', 'müllbeutel', 'waschmittel',
    'weichspüler', 'schwamm', 'putzmittel', 'reiniger', 'gefrierbeutel', 'batterien', 'kerzen',
  ],
};

/** Wortgrenzen-tolerante Suche, längste Treffer gewinnen ("paprikapulver" vor "paprika") */
export function guessCategory(name: string): string {
  const n = name.toLowerCase();
  let best: { cat: string; len: number } | null = null;
  for (const [cat, words] of Object.entries(KEYWORDS)) {
    for (const w of words) {
      const isShort = w.length <= 3;
      const hit = isShort ? new RegExp(`(^|[^a-zäöüß])${w}([^a-zäöüß]|$)`).test(n) : n.includes(w);
      if (hit && (!best || w.length > best.len)) best = { cat, len: w.length };
    }
  }
  return best?.cat ?? 'Sonstiges';
}
