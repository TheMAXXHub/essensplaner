import { schemaOrgAdapter } from './schemaorg.ts';
import type { RecipeSourceAdapter } from './types.ts';

/**
 * Reihenfolge = Priorität. Spezielle Adapter (Cookidoo, Chefkoch – Etappe 3) kommen vor den
 * allgemeinen schema.org-Import, der als Rückfallweg immer zuletzt steht.
 */
export const adapters: RecipeSourceAdapter[] = [schemaOrgAdapter];

export function adapterFor(url: URL): RecipeSourceAdapter {
  return adapters.find((a) => a.canHandle(url)) ?? schemaOrgAdapter;
}
