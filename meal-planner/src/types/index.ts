export type Day =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type MealSlotType = "breakfast" | "lunch" | "dinner" | "snack";

export interface Ingredient {
  id: string;
  name: string;
  quantity: string;
}

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  ingredients: Ingredient[];
  tags: string[];
  servings?: number;
  prepTimeMinutes?: number;
  image?: string;
  createdAt: string;
  updatedAt: string;
  quickAdd?: boolean;
}

export interface PlannedMeal {
  id: string;
  day: Day;
  mealType: MealSlotType;
  recipeId: string;
  notes?: string;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
  createdAt: string;
}

export interface AggregatedIngredient {
  key: string;
  name: string;
  quantities: string[];
  recipeIds: string[];
  recipeNames: string[];
  mealIds: string[];
  mealSlots: { day: Day; mealType: MealSlotType }[];
}
