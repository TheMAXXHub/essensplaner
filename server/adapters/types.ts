/** Einheitliche Schnittstelle für alle Rezeptquellen. */

export interface ImportedRecipe {
  title: string;
  description: string;
  type: 'normal' | 'thermomix' | 'airfryer';
  servings: number;
  prep_minutes: number | null;
  total_minutes: number | null;
  image_url: string | null;
  source_url: string;
  source_name: string;
  ingredients: { amount: number | null; unit: string; name: string; note: string }[];
  steps: ({ text: string } & Record<string, unknown>)[];
}

export interface RecipeSourceAdapter {
  /** Kurzname, z. B. "schema.org", "cookidoo", "chefkoch" */
  id: string;
  label: string;
  canHandle(url: URL): boolean;
  importFromUrl(url: URL): Promise<ImportedRecipe>;
  /** Optional: Favoriten eines verknüpften Kontos (Etappe 3) */
  listFavorites?(credentials: Record<string, string>): Promise<{ url: string; title: string }[]>;
}
