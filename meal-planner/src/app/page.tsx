'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";

import { usePersistentState } from "@/hooks/usePersistentState";
import {
  aggregateIngredientsFromPlan,
  days,
  mealSlotLabels,
  mealSlots,
} from "@/utils/aggregate";
import {
  AggregatedIngredient,
  CustomShoppingItem,
  Day,
  MealSlotType,
  PlannedMeal,
  Recipe,
} from "@/types";
import { starterPlan, starterRecipes } from "@/data/defaults";

type TabId = "planner" | "shopping" | "recipes";

const tabs: { id: TabId; label: string }[] = [
  { id: "planner", label: "Planner" },
  { id: "shopping", label: "Shopping List" },
  { id: "recipes", label: "Recipes" },
];

const classNames = (...values: (string | null | undefined | false)[]) =>
  values.filter(Boolean).join(" ");

const cloneStarterRecipes = () =>
  starterRecipes.map((recipe) => ({
    ...recipe,
    tags: [...recipe.tags],
    ingredients: recipe.ingredients.map((ingredient) => ({ ...ingredient })),
  }));

const cloneStarterPlan = () =>
  starterPlan.map((meal) => ({
    ...meal,
  }));

interface SlotIdentifier {
  day: Day;
  mealType: MealSlotType;
}

interface NewRecipeInput {
  name: string;
  description?: string;
  tags: string[];
  servings?: number;
  prepTimeMinutes?: number;
  ingredients: { name: string; quantity: string }[];
  quickAdd?: boolean;
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("planner");
  const [slotToEdit, setSlotToEdit] = useState<SlotIdentifier | null>(null);

  const [recipes, setRecipes] = usePersistentState<Recipe[]>(
    "meal-planner:recipes",
    () => cloneStarterRecipes(),
  );

  const [plannedMeals, setPlannedMeals] = usePersistentState<PlannedMeal[]>(
    "meal-planner:plan",
    () => cloneStarterPlan(),
  );

  const [customShoppingItems, setCustomShoppingItems] =
    usePersistentState<CustomShoppingItem[]>(
      "meal-planner:custom-items",
      () => [],
    );

  const [autoItemStatus, setAutoItemStatus] = usePersistentState<
    Record<string, boolean>
  >("meal-planner:auto-item-status", () => ({}));

  const planLookup = useMemo(() => {
    const lookup: Record<string, PlannedMeal> = {};
    plannedMeals.forEach((meal) => {
      lookup[`${meal.day}-${meal.mealType}`] = meal;
    });
    return lookup;
  }, [plannedMeals]);

  const recipeLookup = useMemo(() => {
    const map = new Map<string, Recipe>();
    recipes.forEach((recipe) => map.set(recipe.id, recipe));
    return map;
  }, [recipes]);

  const aggregatedIngredients = useMemo(
    () => aggregateIngredientsFromPlan(plannedMeals, recipes),
    [plannedMeals, recipes],
  );

  const recipeUsage = useMemo(() => {
    const usage: Record<string, number> = {};
    plannedMeals.forEach((meal) => {
      usage[meal.recipeId] = (usage[meal.recipeId] ?? 0) + 1;
    });
    return usage;
  }, [plannedMeals]);

  useEffect(() => {
    setAutoItemStatus((previous) => {
      const next: Record<string, boolean> = {};
      let changed = false;

      aggregatedIngredients.forEach((item) => {
        const stored = previous[item.key];
        next[item.key] = stored ?? false;
        if (stored === undefined) {
          changed = true;
        }
      });

      if (Object.keys(previous).length !== Object.keys(next).length) {
        changed = true;
      }

      return changed ? next : previous;
    });
  }, [aggregatedIngredients, setAutoItemStatus]);

  const totalSlots = days.length * mealSlots.length;
  const coveragePercentage = Math.round(
    (plannedMeals.length / totalSlots) * 100,
  );
  const uniqueIngredients = aggregatedIngredients.length;

  const openSlot = (slot: SlotIdentifier) => setSlotToEdit(slot);

  const handleAssignMeal = (
    slot: SlotIdentifier,
    recipeId: string,
    note?: string,
  ) => {
    setPlannedMeals((previous) => {
      const index = previous.findIndex(
        (meal) =>
          meal.day === slot.day && meal.mealType === slot.mealType,
      );

      if (index !== -1) {
        const next = [...previous];
        next[index] = {
          ...next[index],
          recipeId,
          notes: note?.trim() ? note.trim() : undefined,
        };
        return next;
      }

      return [
        ...previous,
        {
          id: crypto.randomUUID(),
          day: slot.day,
          mealType: slot.mealType,
          recipeId,
          notes: note?.trim() ? note.trim() : undefined,
        },
      ];
    });
    setSlotToEdit(null);
  };

  const handleUpdateNote = (slot: SlotIdentifier, note: string) => {
    setPlannedMeals((previous) =>
      previous.map((meal) =>
        meal.day === slot.day && meal.mealType === slot.mealType
          ? { ...meal, notes: note.trim() ? note.trim() : undefined }
          : meal,
      ),
    );
  };

  const handleRemoveMeal = (slot: SlotIdentifier) => {
    setPlannedMeals((previous) =>
      previous.filter(
        (meal) =>
          !(meal.day === slot.day && meal.mealType === slot.mealType),
      ),
    );
    setSlotToEdit(null);
  };

  const handleAddRecipe = (input: NewRecipeInput) => {
    const recipeId = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const recipe: Recipe = {
      id: recipeId,
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      tags: input.tags,
      servings: input.servings,
      prepTimeMinutes: input.prepTimeMinutes,
      quickAdd: input.quickAdd,
      ingredients: input.ingredients.map((ingredient) => ({
        id: crypto.randomUUID(),
        name: ingredient.name.trim(),
        quantity: ingredient.quantity.trim(),
      })),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    setRecipes((previous) => [recipe, ...previous]);
  };

  const handleRemoveRecipe = (recipeId: string) => {
    setRecipes((previous) =>
      previous.filter((recipe) => recipe.id !== recipeId),
    );
    setPlannedMeals((previous) =>
      previous.filter((meal) => meal.recipeId !== recipeId),
    );
  };

  const toggleAutoItem = (key: string) => {
    setAutoItemStatus((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const resetAutoItems = () => {
    setAutoItemStatus({});
  };

  const addCustomShoppingItem = ({
    name,
    quantity,
  }: {
    name: string;
    quantity: string;
  }) => {
    setCustomShoppingItems((previous) => [
      {
        id: crypto.randomUUID(),
        name,
        quantity,
        checked: false,
        createdAt: new Date().toISOString(),
      },
      ...previous,
    ]);
  };

  const toggleCustomShoppingItem = (id: string) => {
    setCustomShoppingItems((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    );
  };

  const removeCustomShoppingItem = (id: string) => {
    setCustomShoppingItems((previous) =>
      previous.filter((item) => item.id !== id),
    );
  };

  const clearPurchasedCustomItems = () => {
    setCustomShoppingItems((previous) =>
      previous.filter((item) => !item.checked),
    );
  };

  const metrics = [
    {
      label: "Weekly coverage",
      value: `${coveragePercentage}%`,
      descriptor: `${plannedMeals.length} of ${totalSlots} meals scheduled`,
    },
    {
      label: "Recipes saved",
      value: recipes.length,
      descriptor: "Curated meals in your library",
    },
    {
      label: "Shopping items",
      value: uniqueIngredients + customShoppingItems.length,
      descriptor: `${uniqueIngredients} from plan · ${customShoppingItems.length} custom`,
    },
  ];

  const activeSlotMeal = slotToEdit
    ? planLookup[`${slotToEdit.day}-${slotToEdit.mealType}`]
    : undefined;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-100 to-slate-200">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <section className="card app-gradient relative overflow-hidden p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.38em] text-sky-600">
                Nourish your week
              </p>
              <h1 className="text-3xl font-semibold text-slate-900 sm:text-4xl">
                Plan meals, stay inspired, and breeze through grocery runs.
              </h1>
              <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                Build a complete weekly plan, keep your favorite recipes in one
                place, and auto-generate a shopping list you can check off on
                the go.
              </p>
            </div>
            <div className="card-muted w-full max-w-xs p-5 sm:p-6">
              <h2 className="text-sm font-medium uppercase tracking-widest text-white/80">
                This week
              </h2>
              <ul className="mt-4 space-y-4 text-sm font-medium text-white/90">
                {metrics.map((metric) => (
                  <li key={metric.label} className="rounded-2xl bg-white/10 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-wide text-white/60">
                        {metric.label}
                      </span>
                      <span className="text-lg font-semibold text-white">
                        {metric.value}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-white/60">
                      {metric.descriptor}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <nav className="flex gap-2 rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-900/5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={classNames(
                "flex-1 rounded-full px-4 py-2 text-sm font-medium transition-all duration-150",
                activeTab === tab.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-900",
              )}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === "planner" && (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {days.map((day) => (
              <article key={day} className="card flex flex-col p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.28em] text-slate-400">
                      {day.substring(0, 3)}
                    </p>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {day}
                    </h2>
                  </div>
                  <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                    {
                      plannedMeals.filter((meal) => meal.day === day)
                        .length
                    }{" "}
                    planned
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {mealSlots.map((mealType) => {
                    const meal =
                      planLookup[`${day}-${mealType}`];
                    const recipe = meal
                      ? recipeLookup.get(meal.recipeId)
                      : null;

                    return (
                      <button
                        key={mealType}
                        type="button"
                        onClick={() => openSlot({ day, mealType })}
                        className={classNames(
                          "w-full rounded-2xl border border-dashed border-slate-200 p-4 text-left transition-all hover:border-slate-300 hover:bg-slate-50",
                          meal && "border-solid border-slate-200 bg-white",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                            {mealSlotLabels[mealType]}
                          </span>
                          {meal?.notes && (
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500">
                              has note
                            </span>
                          )}
                        </div>
                        <div className="mt-2">
                          {recipe ? (
                            <>
                              <p className="text-sm font-semibold text-slate-900">
                                {recipe.name}
                              </p>
                              {recipe.tags.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {recipe.tags.slice(0, 3).map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="text-sm text-slate-400">
                              Tap to schedule a meal
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </section>
        )}

        {activeTab === "shopping" && (
          <ShoppingListView
            aggregated={aggregatedIngredients}
            autoItemStatus={autoItemStatus}
            onToggleAutoItem={toggleAutoItem}
            onResetAutoItems={resetAutoItems}
            customItems={customShoppingItems}
            onAddCustomItem={addCustomShoppingItem}
            onToggleCustomItem={toggleCustomShoppingItem}
            onRemoveCustomItem={removeCustomShoppingItem}
            onClearPurchasedCustomItems={clearPurchasedCustomItems}
          />
        )}

        {activeTab === "recipes" && (
          <RecipeLibraryView
            recipes={recipes}
            recipeUsage={recipeUsage}
            onAddRecipe={handleAddRecipe}
            onRemoveRecipe={handleRemoveRecipe}
          />
        )}
      </div>

      {slotToEdit && (
        <AssignMealDialog
          key={`${slotToEdit.day}-${slotToEdit.mealType}`}
          slot={slotToEdit}
          recipes={recipes}
          existingMeal={activeSlotMeal}
          onClose={() => setSlotToEdit(null)}
          onAssign={(recipeId, note) => {
            handleAssignMeal(slotToEdit, recipeId, note);
          }}
          onRemove={() => {
            handleRemoveMeal(slotToEdit);
          }}
          onSaveNote={(note) => {
            handleUpdateNote(slotToEdit, note);
            setSlotToEdit(null);
          }}
        />
      )}
    </div>
  );
}

interface AssignMealDialogProps {
  slot: SlotIdentifier;
  recipes: Recipe[];
  existingMeal?: PlannedMeal;
  onClose: () => void;
  onAssign: (recipeId: string, note?: string) => void;
  onRemove: () => void;
  onSaveNote: (note: string) => void;
}

function AssignMealDialog({
  slot,
  recipes,
  existingMeal,
  onClose,
  onAssign,
  onRemove,
  onSaveNote,
}: AssignMealDialogProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [note, setNote] = useState(existingMeal?.notes ?? "");

  const filteredRecipes = useMemo(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    if (!trimmed) return recipes;
    return recipes.filter((recipe) => {
      const target =
        recipe.name.toLowerCase() +
        " " +
        recipe.tags.map((tag) => tag.toLowerCase()).join(" ");
      return target.includes(trimmed);
    });
  }, [recipes, searchTerm]);

  const assignedRecipeId = existingMeal?.recipeId;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 px-4 pb-6 pt-10 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-900/10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-sky-600">
              {slot.day}
            </p>
            <h2 className="text-xl font-semibold text-slate-900">
              {mealSlotLabels[slot.mealType]}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose a recipe to add or update notes for this slot.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600 transition hover:bg-slate-200"
          >
            Close
          </button>
        </div>

        <div className="mt-4">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Search recipes
          </label>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="e.g. quinoa, breakfast, salmon"
          />
        </div>

        <div className="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1 scroll-thin">
          {filteredRecipes.map((recipe) => {
            const isActive = recipe.id === assignedRecipeId;
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => onAssign(recipe.id, note)}
                className={classNames(
                  "w-full rounded-2xl border border-slate-200 p-4 text-left transition hover:border-slate-300 hover:bg-slate-50",
                  isActive && "border-slate-900 bg-slate-900/5",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {recipe.name}
                  </h3>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                    {recipe.tags[0] ?? "Recipe"}
                  </span>
                </div>
                {recipe.description && (
                  <p className="mt-2 text-sm text-slate-500 line-clamp-2">
                    {recipe.description}
                  </p>
                )}
                {recipe.tags.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {recipe.tags.slice(1, 5).map((tag) => (
                      <span
                        key={`${recipe.id}-${tag}`}
                        className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
          {filteredRecipes.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
              No recipes match your search. Try adjusting the keywords or add a
              new recipe in the library tab.
            </p>
          )}
        </div>

        <div className="mt-5">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Notes
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="Add prep reminders, side dishes, or substitutions."
          />
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            {existingMeal && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-rose-300 hover:text-rose-500"
              >
                Remove from plan
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {existingMeal && (
              <button
                type="button"
                onClick={() => onSaveNote(note)}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Save & close
              </button>
            )}
            {!existingMeal && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShoppingListViewProps {
  aggregated: AggregatedIngredient[];
  autoItemStatus: Record<string, boolean>;
  onToggleAutoItem: (key: string) => void;
  onResetAutoItems: () => void;
  customItems: CustomShoppingItem[];
  onAddCustomItem: (input: { name: string; quantity: string }) => void;
  onToggleCustomItem: (id: string) => void;
  onRemoveCustomItem: (id: string) => void;
  onClearPurchasedCustomItems: () => void;
}

function ShoppingListView({
  aggregated,
  autoItemStatus,
  onToggleAutoItem,
  onResetAutoItems,
  customItems,
  onAddCustomItem,
  onToggleCustomItem,
  onRemoveCustomItem,
  onClearPurchasedCustomItems,
}: ShoppingListViewProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const totalCheckedAuto = Object.values(autoItemStatus).filter(Boolean).length;
  const totalCheckedCustom = customItems.filter((item) => item.checked).length;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;
    onAddCustomItem({
      name: name.trim(),
      quantity: quantity.trim(),
    });
    setName("");
    setQuantity("");
  };

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Auto-generated from your plan
            </h2>
            <p className="text-sm text-slate-500">
              Check items off while shopping. Tap reset to start fresh.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAutoItems}
            className="self-start rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          >
            Reset ({totalCheckedAuto}/{aggregated.length})
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {aggregated.map((item) => {
            const checked = Boolean(autoItemStatus[item.key]);
            const quantitySummary = Array.from(
              new Set(item.quantities.map((value) => value || "1")),
            ).join(" • ");
            return (
              <label
                key={item.key}
                className={classNames(
                  "flex items-start gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-slate-300",
                  checked && "bg-slate-100/70 opacity-70",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleAutoItem(item.key)}
                  className="mt-1 h-5 w-5 rounded-xl border-slate-300 text-slate-900 focus:ring-slate-400"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {quantitySummary || "As needed"}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                      {item.recipeNames.length} recipe
                      {item.recipeNames.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.mealSlots.map((slot, index) => (
                      <span
                        key={`${item.key}-${slot.day}-${slot.mealType}-${index}`}
                        className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700"
                      >
                        {slot.day.slice(0, 3)} · {mealSlotLabels[slot.mealType]}
                      </span>
                    ))}
                  </div>
                </div>
              </label>
            );
          })}

          {aggregated.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">
              Add meals to your weekly plan to automatically build your shopping
              list. Saved items will appear here grouped by ingredient.
            </p>
          )}
        </div>
      </section>

      <section className="card p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Custom additions
            </h2>
            <p className="text-sm text-slate-500">
              Add pantry staples or household items that aren&apos;t tied to a
              recipe.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearPurchasedCustomItems}
            className="self-start rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          >
            Clear checked ({totalCheckedCustom}/{customItems.length})
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 rounded-2xl bg-slate-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="flex-1 rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              placeholder="Item name"
              required
            />
            <input
              type="text"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="flex-1 rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              placeholder="Quantity or notes"
            />
            <button
              type="submit"
              className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Add item
            </button>
          </div>
        </form>

        <div className="mt-4 space-y-3">
          {customItems.map((item) => (
            <div
              key={item.id}
              className={classNames(
                "flex items-start gap-3 rounded-2xl border border-slate-200 p-4 transition",
                item.checked && "bg-slate-100/70 opacity-70",
              )}
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleCustomItem(item.id)}
                className="mt-1 h-5 w-5 rounded-xl border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              <div className="flex-1">
                <p className="text-sm font-semibold text-slate-900">
                  {item.name}
                </p>
                {item.quantity && (
                  <p className="text-xs text-slate-500">{item.quantity}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemoveCustomItem(item.id)}
                className="rounded-full border border-transparent px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400 transition hover:border-rose-300 hover:text-rose-500"
              >
                Remove
              </button>
            </div>
          ))}

          {customItems.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">
              No custom items yet. Add coffee beans, snacks, or household
              essentials and they&apos;ll stay here until you clear them.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

interface RecipeLibraryViewProps {
  recipes: Recipe[];
  recipeUsage: Record<string, number>;
  onAddRecipe: (input: NewRecipeInput) => void;
  onRemoveRecipe: (recipeId: string) => void;
}

function RecipeLibraryView({
  recipes,
  recipeUsage,
  onAddRecipe,
  onRemoveRecipe,
}: RecipeLibraryViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    recipes[0]?.id ?? null,
  );

  const filteredRecipes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return recipes;
    return recipes.filter((recipe) => {
      const tags = recipe.tags.join(" ").toLowerCase();
      return (
        recipe.name.toLowerCase().includes(term) ||
        tags.includes(term)
      );
    });
  }, [recipes, searchTerm]);

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Recipe library
            </h2>
            <p className="text-sm text-slate-500">
              Save your go-to meals with ingredients to keep your plan and
              shopping list in sync.
            </p>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="Search by name or tag"
          />
        </div>

        <div className="mt-6 space-y-4">
          {filteredRecipes.map((recipe) => {
            const usage = recipeUsage[recipe.id] ?? 0;
            const isExpanded = expandedId === recipe.id;
            return (
              <article
                key={recipe.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
              >
                <div
                  className="flex cursor-pointer items-start justify-between gap-4"
                  onClick={() =>
                    setExpandedId((current) =>
                      current === recipe.id ? null : recipe.id,
                    )
                  }
                >
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-slate-900">
                      {recipe.name}
                    </h3>
                    {recipe.description && (
                      <p className="text-sm text-slate-500">
                        {recipe.description}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {recipe.tags.slice(0, 5).map((tag) => (
                        <span
                          key={`${recipe.id}-${tag}`}
                          className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                      {usage} in plan
                    </span>
                    <button
                      type="button"
                      disabled={usage > 0}
                      onClick={() => onRemoveRecipe(recipe.id)}
                      className={classNames(
                        "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide transition",
                        usage > 0
                          ? "cursor-not-allowed border-slate-100 text-slate-300"
                          : "border-rose-200 text-rose-500 hover:border-rose-300 hover:text-rose-600",
                      )}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <div className="flex flex-wrap gap-4">
                      {recipe.servings && (
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-500">
                          {recipe.servings} servings
                        </span>
                      )}
                      {recipe.prepTimeMinutes && (
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-500">
                          Prep: {recipe.prepTimeMinutes} min
                        </span>
                      )}
                    </div>
                    <div className="mt-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Ingredients
                      </h4>
                      <ul className="mt-2 space-y-2 text-sm">
                        {recipe.ingredients.map((ingredient) => (
                          <li
                            key={ingredient.id}
                            className="flex items-center gap-2"
                          >
                            <span className="h-2 w-2 rounded-full bg-slate-400" />
                            <span className="font-medium text-slate-700">
                              {ingredient.quantity}
                            </span>
                            <span className="text-slate-500">
                              {ingredient.name}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {filteredRecipes.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">
              No recipes found. Try a different search or add a new recipe
              below.
            </p>
          )}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Add a new recipe
        </h2>
        <p className="text-sm text-slate-500">
          Include at least one ingredient so it can be pulled into the shopping
          list automatically.
        </p>
        <RecipeForm onAddRecipe={onAddRecipe} />
      </section>
    </div>
  );
}

interface RecipeFormProps {
  onAddRecipe: (input: NewRecipeInput) => void;
}

function RecipeForm({ onAddRecipe }: RecipeFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [servings, setServings] = useState<string>("");
  const [prepTime, setPrepTime] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<
    { id: string; name: string; quantity: string }[]
  >([{ id: crypto.randomUUID(), name: "", quantity: "" }]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setTags("");
    setServings("");
    setPrepTime("");
    setIngredients([{ id: crypto.randomUUID(), name: "", quantity: "" }]);
    setError(null);
  };

  const handleIngredientChange = (
    id: string,
    field: "name" | "quantity",
    value: string,
  ) => {
    setIngredients((previous) =>
      previous.map((ingredient) =>
        ingredient.id === id
          ? { ...ingredient, [field]: value }
          : ingredient,
      ),
    );
  };

  const addIngredientField = () => {
    setIngredients((previous) => [
      ...previous,
      { id: crypto.randomUUID(), name: "", quantity: "" },
    ]);
  };

  const removeIngredientField = (id: string) => {
    setIngredients((previous) =>
      previous.length === 1
        ? previous
        : previous.filter((ingredient) => ingredient.id !== id),
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim()) {
      setError("Give your recipe a name.");
      return;
    }

    const cleanedIngredients = ingredients
      .map((ingredient) => ({
        name: ingredient.name.trim(),
        quantity: ingredient.quantity.trim(),
      }))
      .filter((ingredient) => ingredient.name);

    if (cleanedIngredients.length === 0) {
      setError("Add at least one ingredient.");
      return;
    }

    const parsedServings = servings ? Number(servings) : undefined;
    const parsedPrep = prepTime ? Number(prepTime) : undefined;

    onAddRecipe({
      name,
      description,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      servings: Number.isNaN(parsedServings) ? undefined : parsedServings,
      prepTimeMinutes: Number.isNaN(parsedPrep) ? undefined : parsedPrep,
      ingredients: cleanedIngredients,
    });

    resetForm();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-4 rounded-3xl border border-slate-200 bg-white p-6"
    >
      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm text-slate-600">
          Recipe name
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="e.g. Lentil soup"
            required
          />
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-600">
          Tags (comma separated)
          <input
            type="text"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="Vegetarian, One pan, Quick"
          />
        </label>
      </div>

      <label className="flex flex-col gap-2 text-sm text-slate-600">
        Description
        <textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
          placeholder="Describe the dish, prep tips, or cooking notes."
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm text-slate-600">
          Servings
          <input
            type="number"
            min={1}
            value={servings}
            onChange={(event) => setServings(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="4"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-600">
          Prep time (minutes)
          <input
            type="number"
            min={0}
            value={prepTime}
            onChange={(event) => setPrepTime(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            placeholder="20"
          />
        </label>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">
            Ingredients
          </h3>
          <button
            type="button"
            onClick={addIngredientField}
            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          >
            Add ingredient
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {ingredients.map((ingredient, index) => (
            <div
              key={ingredient.id}
              className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row"
            >
              <div className="flex-1">
                <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Ingredient name
                </label>
                <input
                  type="text"
                  value={ingredient.name}
                  onChange={(event) =>
                    handleIngredientChange(
                      ingredient.id,
                      "name",
                      event.target.value,
                    )
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                  placeholder="e.g. Chickpeas"
                  required={index === 0}
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Quantity
                </label>
                <input
                  type="text"
                  value={ingredient.quantity}
                  onChange={(event) =>
                    handleIngredientChange(
                      ingredient.id,
                      "quantity",
                      event.target.value,
                    )
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                  placeholder="1 can"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => removeIngredientField(ingredient.id)}
                  className={classNames(
                    "h-10 rounded-2xl border px-3 text-sm font-semibold uppercase tracking-wide",
                    ingredients.length === 1
                      ? "cursor-not-allowed border-slate-200 text-slate-300"
                      : "border-rose-200 text-rose-500 hover:border-rose-300 hover:text-rose-600",
                  )}
                  disabled={ingredients.length === 1}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Save recipe
        </button>
      </div>
    </form>
  );
}
