/** Beispielrezepte für die Demo. likedBy = Index des Profils (0 Mama, 1 Papa, 2 großes Kind, 3 kleines Kind). */
export const seedRecipes: any[] = [
  {
    title: 'Tomatensoße', type: 'thermomix', servings: 4, total_minutes: 25, categories: ['Hauptgerichte', 'Kinder'], likedBy: [0, 2],
    description: 'Grundsoße für Nudeln, Pizza und Lasagne.',
    ingredients: [
      { amount: 1, name: 'Zwiebel', note: 'halbiert' }, { amount: 1, unit: 'Zehe', name: 'Knoblauch' },
      { amount: 20, unit: 'g', name: 'Olivenöl' }, { amount: 800, unit: 'g', name: 'Tomaten', note: 'stückig, Dose' },
      { amount: 1, unit: 'TL', name: 'Salz' }, { amount: 1, unit: 'TL', name: 'Zucker' },
    ],
    steps: [
      { text: 'Zwiebel und Knoblauch in den Mixtopf geben und zerkleinern.', tm_time_sec: 5, tm_speed: '5' },
      { text: 'Mit dem Spatel nach unten schieben, Öl zugeben und andünsten.', tm_time_sec: 180, tm_temp: '120', tm_speed: '1' },
      { text: 'Tomaten, Salz und Zucker zugeben und ohne Messbecher garen.', tm_time_sec: 900, tm_temp: '100', tm_speed: '1', tm_reverse: true },
    ],
  },
  {
    title: 'Spaghetti Bolognese', type: 'thermomix', servings: 4, total_minutes: 40, categories: ['Hauptgerichte', 'Kinder'], likedBy: [0, 1, 2, 3],
    ingredients: [
      { amount: 1, name: 'Zwiebel' }, { amount: 1, name: 'Möhre' }, { amount: 20, unit: 'g', name: 'Olivenöl' },
      { amount: 500, unit: 'g', name: 'Hackfleisch', note: 'gemischt' }, { amount: 800, unit: 'g', name: 'Tomaten', note: 'passiert' },
      { amount: 2, unit: 'EL', name: 'Tomatenmark' }, { amount: 500, unit: 'g', name: 'Spaghetti' }, { amount: 50, unit: 'g', name: 'Parmesan' },
    ],
    steps: [
      { text: 'Zwiebel und Möhre in den Mixtopf geben und zerkleinern.', tm_time_sec: 5, tm_speed: '5' },
      { text: 'Öl zugeben und dünsten.', tm_time_sec: 180, tm_temp: '120', tm_speed: '1' },
      { text: 'Hackfleisch zugeben und anbraten.', tm_mode: 'Anbraten', tm_time_sec: 480, tm_temp: '160', tm_reverse: true },
      { text: 'Tomaten und Tomatenmark zugeben und garen.', tm_time_sec: 1200, tm_temp: '100', tm_speed: 'Sanftrührstufe', tm_reverse: true },
      { text: 'Inzwischen die Spaghetti nach Packungsangabe kochen und mit Parmesan servieren.' },
    ],
  },
  {
    title: 'Knusprige Chicken Nuggets', type: 'airfryer', servings: 4, total_minutes: 30, categories: ['Kinder', 'Abendessen'], likedBy: [2, 3],
    ingredients: [
      { amount: 500, unit: 'g', name: 'Hähnchenbrust' }, { amount: 2, name: 'Eier' }, { amount: 100, unit: 'g', name: 'Paniermehl' },
      { amount: 1, unit: 'TL', name: 'Paprikapulver', note: 'edelsüß' }, { amount: 1, unit: 'EL', name: 'Öl' }, { amount: 1, name: 'Ketchup', unit: 'Glas' },
    ],
    steps: [
      { text: 'Hähnchen in mundgerechte Stücke schneiden, durch die verquirlten Eier ziehen und im Paniermehl mit Paprika wenden.' },
      { text: 'Mit etwas Öl beträufeln und im Airfryer garen.', af_temp: 200, af_time_min: 12, af_shake: true },
    ],
  },
  {
    title: 'Pfannkuchen', type: 'normal', servings: 4, total_minutes: 30, categories: ['Frühstück', 'Kinder'], likedBy: [1, 3],
    ingredients: [
      { amount: 250, unit: 'g', name: 'Mehl' }, { amount: 3, name: 'Eier' }, { amount: 500, unit: 'ml', name: 'Milch' },
      { amount: 1, unit: 'Prise', name: 'Salz' }, { amount: 2, unit: 'EL', name: 'Butter', note: 'zum Ausbacken' },
    ],
    steps: [{ text: 'Mehl, Eier, Milch und Salz glatt verrühren und 10 Minuten quellen lassen.' }, { text: 'In heißer Butter nacheinander dünne Pfannkuchen ausbacken.' }],
  },
  {
    title: 'Ofengemüse mit Feta', type: 'normal', servings: 4, total_minutes: 45, categories: ['Hauptgerichte'], likedBy: [0],
    ingredients: [
      { amount: 600, unit: 'g', name: 'Kartoffeln' }, { amount: 2, name: 'Paprika', note: 'rot' }, { amount: 1, name: 'Zucchini' },
      { amount: 1, name: 'Zwiebel', note: 'rot' }, { amount: 200, unit: 'g', name: 'Feta' }, { amount: 3, unit: 'EL', name: 'Olivenöl' },
    ],
    steps: [{ text: 'Gemüse in Stücke schneiden, mit Öl und Salz mischen und auf ein Blech geben.' }, { text: 'Bei 200 °C etwa 35 Minuten backen, Feta zerbröseln und die letzten 10 Minuten mitbacken.' }],
  },
  {
    title: 'Milchreis', type: 'thermomix', servings: 4, total_minutes: 40, categories: ['Desserts', 'Kinder'], likedBy: [2, 3],
    ingredients: [
      { amount: 1000, unit: 'g', name: 'Milch' }, { amount: 200, unit: 'g', name: 'Milchreis' }, { amount: 60, unit: 'g', name: 'Zucker' },
      { amount: 1, unit: 'Prise', name: 'Salz' }, { amount: 1, unit: 'TL', name: 'Zimt', note: 'zum Bestreuen' },
    ],
    steps: [
      { text: 'Milch, Milchreis, Zucker und Salz in den Mixtopf geben und garen.', tm_time_sec: 1800, tm_temp: '90', tm_speed: '1', tm_reverse: true },
      { text: 'Etwas ruhen lassen und mit Zimt servieren.' },
    ],
  },
];
