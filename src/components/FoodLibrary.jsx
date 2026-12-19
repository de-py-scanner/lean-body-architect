import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { calculateRecipePortion } from '../utils/coachingEngine';
import { fmtDe } from '../utils/formatters';
import NumericInput from './NumericInput';

const EMPTY_FOOD = {
  id: null,
  name: '',
  brand: '',
  kcalPer100g: '',
  proteinPer100g: '',
  carbsPer100g: '',
  fatPer100g: '',
  favorite: true,
};

const EMPTY_RECIPE = {
  id: null,
  name: '',
  servings: 2,
  totalKcal: '',
  totalProtein: '',
  totalCarbs: '',
  totalFat: '',
  notes: '',
};

const FoodLibrary = () => {
  const {
    customFoods,
    recipes,
    saveCustomFood,
    deleteCustomFood,
    restoreCustomFood,
    toggleFoodFavorite,
    saveRecipe,
    deleteRecipe,
    restoreRecipe,
  } = useApp();
  const { showToast } = useToast();

  const [foodForm, setFoodForm] = useState(EMPTY_FOOD);
  const [recipeForm, setRecipeForm] = useState(EMPTY_RECIPE);

  const isEditingFood = Boolean(foodForm.id);
  const isEditingRecipe = Boolean(recipeForm.id);

  const handleSaveFood = (e) => {
    e.preventDefault();
    if (!foodForm.name.trim()) return;
    saveCustomFood({
      ...foodForm,
      id: foodForm.id || undefined,
    });
    showToast(
      isEditingFood
        ? `✅ „${foodForm.name.trim()}“ aktualisiert.`
        : `✅ „${foodForm.name.trim()}“ hinzugefügt.`,
      { type: 'success' }
    );
    setFoodForm(EMPTY_FOOD);
  };

  const handleEditFood = (food) => {
    setFoodForm({
      id: food.id,
      name: food.name,
      brand: food.brand || '',
      kcalPer100g: food.kcalPer100g,
      proteinPer100g: food.proteinPer100g,
      carbsPer100g: food.carbsPer100g,
      fatPer100g: food.fatPer100g,
      favorite: Boolean(food.favorite),
    });
  };

  const handleDeleteFood = (food) => {
    deleteCustomFood(food.id);
    if (foodForm.id === food.id) setFoodForm(EMPTY_FOOD);
    showToast(`„${food.name}“ gelöscht.`, {
      type: 'info',
      actionLabel: 'Rückgängig',
      onAction: () => restoreCustomFood(food),
    });
  };

  const handleSaveRecipe = (e) => {
    e.preventDefault();
    if (!recipeForm.name.trim()) return;
    saveRecipe({
      ...recipeForm,
      id: recipeForm.id || undefined,
    });
    showToast(
      isEditingRecipe
        ? `✅ Rezept „${recipeForm.name.trim()}“ aktualisiert.`
        : `✅ Rezept „${recipeForm.name.trim()}“ gespeichert.`,
      { type: 'success' }
    );
    setRecipeForm(EMPTY_RECIPE);
  };

  const handleEditRecipe = (recipe) => {
    setRecipeForm({
      id: recipe.id,
      name: recipe.name,
      servings: recipe.servings,
      totalKcal: recipe.totalKcal,
      totalProtein: recipe.totalProtein,
      totalCarbs: recipe.totalCarbs,
      totalFat: recipe.totalFat,
      notes: recipe.notes || '',
    });
  };

  const handleDeleteRecipe = (recipe) => {
    deleteRecipe(recipe.id);
    if (recipeForm.id === recipe.id) setRecipeForm(EMPTY_RECIPE);
    showToast(`Rezept „${recipe.name}“ gelöscht.`, {
      type: 'info',
      actionLabel: 'Rückgängig',
      onAction: () => restoreRecipe(recipe),
    });
  };

  const previewPortion = calculateRecipePortion(recipeForm, 1);

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Meal-Prep Recipes Section (Rule 5) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Meal-Prep Rezepte (Portions-Validierung)
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Speichere gekochte Rezepte explizit mit <code>servings</code> (z. B. 2 für „für zweimal gekocht“), um Divisionsfehler beim Loggen auszuschließen.
            </p>
          </div>
          {isEditingRecipe && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              ✏️ Bearbeitungsmodus
            </span>
          )}
        </div>

        <form onSubmit={handleSaveRecipe} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Rezeptname (z. B. Chili sin Carne)"
            value={recipeForm.name}
            onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            allowDecimal={false}
            min={1}
            max={50}
            fallbackValue={1}
            required
            placeholder="Portionen (servings)"
            value={recipeForm.servings}
            onChange={(val) => setRecipeForm({ ...recipeForm, servings: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            allowDecimal={false}
            min={0}
            max={50000}
            required
            placeholder="Gesamt-kcal (Topf)"
            value={recipeForm.totalKcal}
            onChange={(val) => setRecipeForm({ ...recipeForm, totalKcal: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={5000}
            placeholder="Gesamt-Protein (g)"
            value={recipeForm.totalProtein}
            onChange={(val) => setRecipeForm({ ...recipeForm, totalProtein: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={10000}
            placeholder="Gesamt-KH (g)"
            value={recipeForm.totalCarbs}
            onChange={(val) => setRecipeForm({ ...recipeForm, totalCarbs: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={5000}
            placeholder="Gesamt-Fett (g)"
            value={recipeForm.totalFat}
            onChange={(val) => setRecipeForm({ ...recipeForm, totalFat: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="text"
            placeholder="Notizen / Zutaten"
            value={recipeForm.notes}
            onChange={(e) => setRecipeForm({ ...recipeForm, notes: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
              Vorschau pro Portion (1/{previewPortion.totalServings}): {fmtDe(previewPortion.kcal)} kcal | {fmtDe(previewPortion.protein)}g P | {fmtDe(previewPortion.carbs)}g KH | {fmtDe(previewPortion.fat)}g F
            </span>
            <div className="flex gap-2">
              {isEditingRecipe && (
                <button
                  type="button"
                  onClick={() => setRecipeForm(EMPTY_RECIPE)}
                  className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold hover:bg-gray-300 dark:hover:bg-gray-600"
                >
                  Abbrechen
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                {isEditingRecipe ? '✅ Änderungen speichern' : '+ Rezept speichern'}
              </button>
            </div>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {recipes.map((r) => {
            const p = calculateRecipePortion(r, 1);
            const activeEdit = recipeForm.id === r.id;
            return (
              <div
                key={r.id}
                className={`p-3.5 rounded-lg border flex justify-between items-start gap-2 ${
                  activeEdit
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-900/25'
                    : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40'
                }`}
              >
                <div>
                  <div className="font-bold text-gray-900 dark:text-white">{r.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    1/{r.servings} Portion: <strong>{fmtDe(p.kcal)} kcal</strong> | P {fmtDe(p.protein)}g | KH {fmtDe(p.carbs)}g | F {fmtDe(p.fat)}g
                  </div>
                  {r.notes && <div className="text-xs text-gray-400 mt-0.5">{r.notes}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditRecipe(r)}
                    className="px-2 py-1 rounded bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 text-xs font-bold"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecipe(r)}
                    className="text-red-500 hover:text-red-700 text-xs font-bold"
                  >
                    Löschen
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Local Food Register */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Lokale Lebensmittel-Datenbank (pro 100g)
          </h2>
          {isEditingFood && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              ✏️ Bearbeitungsmodus
            </span>
          )}
        </div>

        <form onSubmit={handleSaveFood} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            placeholder="Name"
            value={foodForm.name}
            onChange={(e) => setFoodForm({ ...foodForm, name: e.target.value })}
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            allowDecimal={false}
            min={0}
            max={1000}
            required
            placeholder="kcal / 100g"
            value={foodForm.kcalPer100g}
            onChange={(val) => setFoodForm({ ...foodForm, kcalPer100g: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={100}
            placeholder="Protein / 100g"
            value={foodForm.proteinPer100g}
            onChange={(val) => setFoodForm({ ...foodForm, proteinPer100g: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={100}
            placeholder="KH / 100g"
            value={foodForm.carbsPer100g}
            onChange={(val) => setFoodForm({ ...foodForm, carbsPer100g: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            min={0}
            max={100}
            placeholder="Fett / 100g"
            value={foodForm.fatPer100g}
            onChange={(val) => setFoodForm({ ...foodForm, fatPer100g: val })}
            className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <div className="lg:col-span-6 flex justify-end gap-2">
            {isEditingFood && (
              <button
                type="button"
                onClick={() => setFoodForm(EMPTY_FOOD)}
                className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold hover:bg-gray-300 dark:hover:bg-gray-600"
              >
                Abbrechen
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              {isEditingFood ? '✅ Änderungen speichern' : '+ Lebensmittel hinzufügen'}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
              <tr>
                <th className="px-3 py-2.5">Fav</th>
                <th className="px-3 py-2.5">Lebensmittel</th>
                <th className="px-3 py-2.5 text-right">kcal</th>
                <th className="px-3 py-2.5 text-right">Protein</th>
                <th className="px-3 py-2.5 text-right">KH</th>
                <th className="px-3 py-2.5 text-right">Fett</th>
                <th className="px-3 py-2.5 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
              {customFoods.map((f) => {
                const activeEdit = foodForm.id === f.id;
                return (
                  <tr
                    key={f.id}
                    className={activeEdit ? 'bg-blue-50/70 dark:bg-blue-900/25' : undefined}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => toggleFoodFavorite(f.id)}
                        className="text-lg"
                        title="Favorit umschalten"
                      >
                        {f.favorite ? '⭐' : '☆'}
                      </button>
                    </td>
                    <td className="px-3 py-2 font-medium">{f.name}</td>
                    <td className="px-3 py-2 text-right font-semibold">{fmtDe(f.kcalPer100g)}</td>
                    <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400">
                      {fmtDe(f.proteinPer100g)}g
                    </td>
                    <td className="px-3 py-2 text-right">{fmtDe(f.carbsPer100g)}g</td>
                    <td className="px-3 py-2 text-right">{fmtDe(f.fatPer100g)}g</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleEditFood(f)}
                        className="px-2 py-1 rounded bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 text-xs font-bold"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFood(f)}
                        className="text-red-500 hover:text-red-700 text-xs font-bold"
                      >
                        Löschen
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FoodLibrary;
