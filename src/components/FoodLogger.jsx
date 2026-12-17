import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { searchOpenFoodFacts } from '../utils/openFoodFacts';
import { calculateRecipePortion } from '../utils/coachingEngine';

const MEAL_SLOTS = ['Frühstück', 'Mittagessen', 'Pre-Workout', 'Post-Workout', 'Abendessen', 'Snack'];

const FoodLogger = () => {
  const {
    selectedDate,
    customFoods,
    recipes,
    addMealEntry,
    saveCustomFood,
    setView,
  } = useApp();

  const [tab, setTab] = useState('off'); // 'off' | 'local' | 'recipes' | 'manual'
  const [mealSlot, setMealSlot] = useState('Mittagessen');
  const [query, setQuery] = useState('');
  const [grams, setGrams] = useState(100);
  const [offResults, setOffResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Manual quick entry
  const [manual, setManual] = useState({
    name: '',
    amountLabel: '1 Portion',
    kcal: '',
    protein: '',
    carbs: '',
    fat: '',
  });

  const [servingsMap, setServingsMap] = useState({});

  const flashFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleOffSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const results = await searchOpenFoodFacts(query);
      setOffResults(results);
      if (results.length === 0) {
        setError('Keine Treffer bei Open Food Facts gefunden. Probiere einen anderen Begriff oder Barcode.');
      }
    } catch (err) {
      setError(err.message || 'Fehler bei der Open Food Facts Abfrage.');
    } finally {
      setLoading(false);
    }
  };

  const logFoodPer100g = (food) => {
    const g = Math.max(1, Number(grams) || 100);
    const factor = g / 100;
    addMealEntry(selectedDate, {
      mealSlot,
      name: food.brand ? `${food.name} (${food.brand})` : food.name,
      amountLabel: `${g}g`,
      grams: g,
      kcal: Math.round(food.kcalPer100g * factor),
      protein: Number((food.proteinPer100g * factor).toFixed(1)),
      carbs: Number((food.carbsPer100g * factor).toFixed(1)),
      fat: Number((food.fatPer100g * factor).toFixed(1)),
    });
    flashFeedback(`✅ ${food.name} (${g}g) für ${selectedDate} geloggt.`);
  };

  const logRecipe = (recipe) => {
    const eaten = Number(servingsMap[recipe.id]) || 1;
    const portion = calculateRecipePortion(recipe, eaten);
    addMealEntry(selectedDate, {
      mealSlot,
      name: recipe.name,
      amountLabel: `${portion.servingsEaten} / ${portion.totalServings} Portion(en)`,
      kcal: portion.kcal,
      protein: portion.protein,
      carbs: portion.carbs,
      fat: portion.fat,
    });
    flashFeedback(`✅ ${recipe.name} (${portion.servingsEaten}/${portion.totalServings}) geloggt.`);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manual.name.trim()) return;
    addMealEntry(selectedDate, {
      mealSlot,
      name: manual.name.trim(),
      amountLabel: manual.amountLabel || '1 Portion',
      kcal: Number(manual.kcal) || 0,
      protein: Number(manual.protein) || 0,
      carbs: Number(manual.carbs) || 0,
      fat: Number(manual.fat) || 0,
    });
    flashFeedback(`✅ ${manual.name.trim()} geloggt.`);
    setManual({ name: '', amountLabel: '1 Portion', kcal: '', protein: '', carbs: '', fat: '' });
  };

  const filteredLocal = customFoods.filter((f) =>
    `${f.name} ${f.brand || ''}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Lebensmittel loggen ({selectedDate})
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Open Food Facts API, lokale Offline-Favoriten oder Meal-Prep-Portionen
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={mealSlot}
              onChange={(e) => setMealSlot(e.target.value)}
              className="px-3 py-2 rounded-lg text-sm font-medium bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            >
              {MEAL_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Menge (g):</label>
              <input
                type="number"
                min="1"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                className="w-20 px-2.5 py-2 rounded-lg text-sm font-semibold bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
              />
            </div>
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="px-3 py-2 rounded-lg text-sm font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              Zum Dashboard
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 text-sm font-semibold">
            {feedback}
          </div>
        )}

        {/* Source Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-3 mb-4">
          {[
            { id: 'off', label: '🌐 Open Food Facts Suche' },
            { id: 'local', label: `⭐ Lokale DB (${customFoods.length})` },
            { id: 'recipes', label: `🍲 Meal-Prep Rezepte (${recipes.length})` },
            { id: 'manual', label: '✏️ Schnelleingabe' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Open Food Facts */}
        {tab === 'off' && (
          <div className="space-y-4">
            <form onSubmit={handleOffSearch} className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Produktname oder Barcode (z. B. Magerquark, Haferflocken, 4008400404127)..."
                className="flex-1 px-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
              >
                {loading ? 'Suche...' : 'Suchen'}
              </button>
            </form>

            {error && (
              <div className="p-3 rounded-lg bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 text-sm">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {offResults.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{item.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {item.brand || 'Open Food Facts'} {item.barcode ? `• EAN ${item.barcode}` : ''}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                        {item.kcalPer100g} kcal/100g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                        P: {item.proteinPer100g}g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                        KH: {item.carbsPer100g}g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200">
                        F: {item.fatPer100g}g
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => logFoodPer100g(item)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                    >
                      + {grams}g loggen
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveCustomFood({ ...item, favorite: true });
                        flashFeedback(`⭐ "${item.name}" in lokale Favoriten gespeichert.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold hover:bg-gray-300 dark:hover:bg-gray-600"
                    >
                      ⭐ Merken
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Local Food Database */}
        {tab === 'local' && (
          <div className="space-y-4">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Lokale Lebensmittel filtern..."
              className="w-full px-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLocal.map((food) => (
                <div
                  key={food.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">
                      {food.favorite ? '⭐ ' : ''}
                      {food.name}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      100g: <strong>{food.kcalPer100g} kcal</strong> | P {food.proteinPer100g}g | KH {food.carbsPer100g}g | F {food.fatPer100g}g
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => logFoodPer100g(food)}
                    className="w-full px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                  >
                    + {grams}g loggen ({Math.round((food.kcalPer100g * (Number(grams) || 100)) / 100)} kcal)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Meal-Prep Recipes (Rule 5: Explicit Servings Division) */}
        {tab === 'recipes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map((recipe) => {
              const eaten = Number(servingsMap[recipe.id]) || 1;
              const portion = calculateRecipePortion(recipe, eaten);
              return (
                <div
                  key={recipe.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 space-y-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{recipe.name}</div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{recipe.notes}</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-1">
                      Gesamt-Rezept: {recipe.totalKcal} kcal ÷ {recipe.servings} Portionen
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                        Gegessene Portionen:
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max={recipe.servings}
                        value={eaten}
                        onChange={(e) =>
                          setServingsMap((prev) => ({ ...prev, [recipe.id]: e.target.value }))
                        }
                        className="w-16 px-2 py-1 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => logRecipe(recipe)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                    >
                      + Loggen ({portion.kcal} kcal / {portion.protein}g P)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 4: Manual Entry */}
        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Lebensmittel / Gericht"
              value={manual.name}
              onChange={(e) => setManual({ ...manual, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="text"
              placeholder="Menge (z. B. 1 Teller, 250g)"
              value={manual.amountLabel}
              onChange={(e) => setManual({ ...manual, amountLabel: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="number"
              required
              placeholder="Kalorien (kcal)"
              value={manual.kcal}
              onChange={(e) => setManual({ ...manual, kcal: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Protein (g)"
              value={manual.protein}
              onChange={(e) => setManual({ ...manual, protein: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Kohlenhydrate (g)"
              value={manual.carbs}
              onChange={(e) => setManual({ ...manual, carbs: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Fett (g)"
              value={manual.fat}
              onChange={(e) => setManual({ ...manual, fat: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                + Eintrag speichern
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default FoodLogger;
