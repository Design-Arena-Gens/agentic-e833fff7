import {
  AggregatedIngredient,
  Day,
  MealSlotType,
  PlannedMeal,
  Recipe,
} from "@/types";

const normalizeName = (value: string) => value.trim().toLowerCase();

export const days: Day[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const mealSlots: MealSlotType[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];

export const mealSlotLabels: Record<MealSlotType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export function aggregateIngredientsFromPlan(
  plannedMeals: PlannedMeal[],
  recipes: Recipe[],
): AggregatedIngredient[] {
  const map = new Map<string, AggregatedIngredient>();

  plannedMeals.forEach((meal) => {
    const recipe = recipes.find((item) => item.id === meal.recipeId);
    if (!recipe) return;

    recipe.ingredients.forEach((ingredient) => {
      const key = normalizeName(ingredient.name);
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: ingredient.name.trim(),
          quantities: [],
          recipeIds: [],
          recipeNames: [],
          mealIds: [],
          mealSlots: [],
        });
      }

      const aggregate = map.get(key)!;
      aggregate.quantities.push(ingredient.quantity.trim());

      if (!aggregate.recipeIds.includes(recipe.id)) {
        aggregate.recipeIds.push(recipe.id);
        aggregate.recipeNames.push(recipe.name);
      }

      aggregate.mealIds.push(meal.id);
      aggregate.mealSlots.push({ day: meal.day, mealType: meal.mealType });
    });
  });

  return Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
