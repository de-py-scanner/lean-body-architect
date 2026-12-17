import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { calculateRecipePortion } from '../utils/coachingEngine';

const FoodLibrary = () => {
  const {
    customFoods,
    recipes,
    saveCustomFood,
    deleteCustomFood,
    toggleFoodFavorite,
    saveRecipe,
    deleteRecipe,
  } = useApp();

  const [newFood, setNewFood] = useState({
    name: '',
    brand: '',
    kcalPer100g: '',
    proteinPer100g: '',
    carbsPer100g: '',
    fatPer100g: '',
    favorite: true,
  });

  const [newRecipe, setNewRecipe] = useState({
    name: '',
    servings: 2,
    totalKcal: '',
    totalProtein: '',
    totalCarbs: '',
    totalFat: '',
    notes: '',
  });

  const handleAddFood = (e) => {
    e.preventDefault();
    if (!newFood.name.trim()) return;
    saveCustomFood(newFood);
    setNewFood({
      name: '',
      brand: '',
      kcalPer100g: '',
      proteinPer100g: '',
      carbsPer100g: '',
      fatPer100g: '',
      favorite: true,
    });
  };

  const handleAddRecipe = (e) => {
    e.preventDefault();
    if (!newRecipe.name.trim()) return;
    saveRecipe(newRecipe);
    setNewRecipe({
      name: '',
      servings: 2,
      totalKcal: '',
      totalProtein: '',
      totalCarbs: '',
      totalFat: '',
      notes: '',
    });
  };

  const previewPortion = calculateRecipePortion(newRecipe, 1);

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Meal-Prep Recipes Section (Rule 5) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Meal-Prep Rezepte (Portions-Validierung)
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Speichere gekochte Rezepte explizit mit <code>servings</code> (z. B. 2 für „für zweimal gekocht“), um Divisionsfehler beim Loggen auszuschließen.
          </p>
        </div>

        <form onSubmit={handleAddRecipe} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Rezeptname (z. B. Chili sin Carne)"
            value={newRecipe.name}
            onChange={(e) => setNewRecipe({ ...newRecipe, name: e.target.value })}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            min="1"
            required
            placeholder="Portionen (servings)"
            value={newRecipe.servings}
            onChange={(e) => setNewRecipe({ ...newRecipe, servings: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            required
            placeholder="Gesamt-kcal (Topf)"
            value={newRecipe.totalKcal}
            onChange={(e) => setNewRecipe({ ...newRecipe, totalKcal: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Gesamt-Protein (g)"
            value={newRecipe.totalProtein}
            onChange={(e) => setNewRecipe({ ...newRecipe, totalProtein: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Gesamt-KH (g)"
            value={newRecipe.totalCarbs}
            onChange={(e) => setNewRecipe({ ...newRecipe, totalCarbs: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Gesamt-Fett (g)"
            value={newRecipe.totalFat}
            onChange={(e) => setNewRecipe({ ...newRecipe, totalFat: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="text"
            placeholder="Notizen / Zutaten"
            value={newRecipe.notes}
            onChange={(e) => setNewRecipe({ ...newRecipe, notes: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
              Vorschau pro Portion (1/{previewPortion.totalServings}): {previewPortion.kcal} kcal | {previewPortion.protein}g P | {previewPortion.carbs}g KH | {previewPortion.fat}g F
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              + Rezept speichern
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {recipes.map((r) => {
            const p = calculateRecipePortion(r, 1);
            return (
              <div
                key={r.id}
                className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex justify-between items-start gap-2"
              >
                <div>
                  <div className="font-bold text-gray-900 dark:text-white">{r.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    1/{r.servings} Portion: <strong>{p.kcal} kcal</strong> | P {p.protein}g | KH {p.carbs}g | F {p.fat}g
                  </div>
                  {r.notes && <div className="text-xs text-gray-400 mt-0.5">{r.notes}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteRecipe(r.id)}
                  className="text-red-500 hover:text-red-700 text-xs font-bold"
                >
                  Löschen
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Local Food Register */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Lokale Lebensmittel-Datenbank (pro 100g)
        </h2>

        <form onSubmit={handleAddFood} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            placeholder="Name"
            value={newFood.name}
            onChange={(e) => setNewFood({ ...newFood, name: e.target.value })}
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            required
            placeholder="kcal / 100g"
            value={newFood.kcalPer100g}
            onChange={(e) => setNewFood({ ...newFood, kcalPer100g: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Protein / 100g"
            value={newFood.proteinPer100g}
            onChange={(e) => setNewFood({ ...newFood, proteinPer100g: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="KH / 100g"
            value={newFood.carbsPer100g}
            onChange={(e) => setNewFood({ ...newFood, carbsPer100g: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Fett / 100g"
            value={newFood.fatPer100g}
            onChange={(e) => setNewFood({ ...newFood, fatPer100g: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <div className="lg:col-span-6 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              + Lebensmittel hinzufügen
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
              {customFoods.map((f) => (
                <tr key={f.id}>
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
                  <td className="px-3 py-2 text-right font-semibold">{f.kcalPer100g}</td>
                  <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400">{f.proteinPer100g}g</td>
                  <td className="px-3 py-2 text-right">{f.carbsPer100g}g</td>
                  <td className="px-3 py-2 text-right">{f.fatPer100g}g</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => deleteCustomFood(f.id)}
                      className="text-red-500 hover:text-red-700 text-xs font-bold"
                    >
                      Löschen
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FoodLibrary;
