export type Role = 'parent' | 'child';
export type RecipeType = 'normal' | 'thermomix' | 'airfryer';
export type Meal = 'breakfast' | 'lunch' | 'dinner';

export interface User {
  id: number;
  name: string;
  role: Role;
  color: string;
  avatar: string;
  has_pin: boolean;
  sort: number;
}

export interface Category {
  id: number;
  name: string;
  sort: number;
}

export interface Ingredient {
  id?: number;
  amount: number | null;
  unit: string;
  name: string;
  note: string;
}

export interface Step {
  id?: number;
  text: string;
  tm_time_sec?: number | null;
  tm_temp?: string | null;
  tm_speed?: string | null;
  tm_reverse?: boolean;
  tm_mode?: string | null;
  af_temp?: number | null;
  af_time_min?: number | null;
  af_shake?: boolean;
}

export interface RecipeSummary {
  id: number;
  title: string;
  description: string;
  type: RecipeType;
  servings: number;
  prep_minutes: number | null;
  total_minutes: number | null;
  image_url: string | null;
  source_name: string | null;
  category_ids: number[];
  like_user_ids: number[];
}

export interface Recipe extends RecipeSummary {
  source_url: string | null;
  ingredients: Ingredient[];
  steps: Step[];
}

export type RecipeDraft = Omit<Recipe, 'id' | 'like_user_ids'> & { id?: number };

export interface PlanEntry {
  id: number;
  date: string;
  meal: Meal;
  recipe_id: number | null;
  title: string | null;
  servings: number;
  recipe_title: string | null;
  image_url: string | null;
  recipe_type: RecipeType | null;
  recipe_servings: number | null;
}

export interface ShoppingList {
  id: number;
  name: string;
  sort: number;
  open_count: number;
}

export interface ShoppingItem {
  id: number;
  list_id: number;
  category_id: number | null;
  name: string;
  amount: number | null;
  unit: string;
  checked: number;
  sort: number;
  from_plan: number;
}

export interface PlanIngredient {
  key: string;
  name: string;
  quantities: { amount: number | null; unit: string }[];
  sources: string[];
  category_id: number | null;
}

export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'lunch', label: 'Mittag' },
  { id: 'dinner', label: 'Abend' },
];

export const RECIPE_TYPES: { id: RecipeType; label: string; icon: string }[] = [
  { id: 'normal', label: 'Normal', icon: '🍳' },
  { id: 'thermomix', label: 'Thermomix', icon: '🥣' },
  { id: 'airfryer', label: 'Airfryer', icon: '🍟' },
];
