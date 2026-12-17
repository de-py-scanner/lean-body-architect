import { useState } from 'react';
import { scaleMealPortion } from '../utils/coachingEngine';

const MEAL_SLOTS = ['Frühstück', 'Mittagessen', 'Pre-Workout', 'Post-Workout', 'Abendessen', 'Snack'];

const extractGrams = (meal) => {
  if (Number(meal.grams) > 0) return Number(meal.grams);
  const match = String(meal.amountLabel || '').match(/(\d+(?:[.,]\d+)?)\s*g/i);
  return match ? Number(match[1].replace(',', '.')) : '';
};

const MealTable = ({
  meals = [],
  totals,
  targets,
  deltaKcal,
  onUpdateMeal,
  onDeleteMeal,
  emptyMessage = 'Noch keine Mahlzeiten für diesen Tag geloggt.',
}) => {
  const [editingId, setEditingId] = useState(null);
  const [baseMeal, setBaseMeal] = useState(null);
  const [draft, setDraft] = useState(null);

  const startEdit = (meal) => {
    setEditingId(meal.id);
    setBaseMeal(meal);
    setDraft({
      ...meal,
      gramsInput: extractGrams(meal),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setBaseMeal(null);
    setDraft(null);
  };

  const handleGramsChange = (val) => {
    const num = Number(val);
    if (!baseMeal) return;
    const baseG = extractGrams(baseMeal);
    if (num > 0 && baseG > 0) {
      const scaled = scaleMealPortion(baseMeal, { newGrams: num });
      setDraft({
        ...draft,
        grams: scaled.grams,
        gramsInput: val,
        amountLabel: scaled.amountLabel,
        kcal: scaled.kcal,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
      });
    } else {
      setDraft({
        ...draft,
        gramsInput: val,
        grams: num > 0 ? num : null,
        amountLabel: val ? `${val}g` : draft.amountLabel,
      });
    }
  };

  const handleFactorClick = (factor) => {
    if (!baseMeal) return;
    const scaled = scaleMealPortion(baseMeal, { factor });
    setDraft({
      ...draft,
      grams: scaled.grams,
      gramsInput: scaled.grams || '',
      amountLabel: scaled.amountLabel,
      kcal: scaled.kcal,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
    });
  };

  const saveEdit = () => {
    if (!draft || !editingId) return;
    onUpdateMeal(editingId, {
      mealSlot: draft.mealSlot,
      name: draft.name,
      amountLabel: draft.amountLabel,
      grams: draft.grams,
      kcal: draft.kcal,
      protein: draft.protein,
      carbs: draft.carbs,
      fat: draft.fat,
    });
    cancelEdit();
  };

  if (meals.length === 0) {
    return (
      <div className="p-8 text-center text-gray-500 dark:text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-gray-50 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 uppercase text-xs">
          <tr>
            <th className="px-4 py-3">Mahlzeit</th>
            <th className="px-4 py-3">Lebensmittel</th>
            <th className="px-4 py-3">Portion</th>
            <th className="px-4 py-3 text-right">kcal</th>
            <th className="px-4 py-3 text-right">Protein</th>
            <th className="px-4 py-3 text-right">KH</th>
            <th className="px-4 py-3 text-right">Fett</th>
            <th className="px-4 py-3 text-right">Aktion</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
          {meals.map((m) =>
            editingId === m.id && draft ? (
              <tr key={m.id} className="bg-blue-50/70 dark:bg-blue-900/20">
                <td colSpan="8" className="p-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                        ✏️ Mahlzeit bearbeiten
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-gray-500 dark:text-gray-400">Schnell-Skalierung:</span>
                        {[0.5, 0.75, 1, 1.5, 2].map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => handleFactorClick(f)}
                            className="px-2 py-1 rounded text-xs font-bold bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 hover:bg-blue-100 dark:hover:bg-blue-800 transition"
                          >
                            {f}×
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Mahlzeit</label>
                        <select
                          value={draft.mealSlot}
                          onChange={(e) => setDraft({ ...draft, mealSlot: e.target.value })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        >
                          {MEAL_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="lg:col-span-2">
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Lebensmittel</label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                          Gramm (skaliert Makros)
                        </label>
                        <input
                          type="number"
                          min="1"
                          placeholder="z. B. 250"
                          value={draft.gramsInput}
                          onChange={(e) => handleGramsChange(e.target.value)}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-blue-400 dark:border-blue-500 text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Portions-Label</label>
                        <input
                          type="text"
                          value={draft.amountLabel}
                          onChange={(e) => setDraft({ ...draft, amountLabel: e.target.value })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">kcal</label>
                        <input
                          type="number"
                          value={draft.kcal}
                          onChange={(e) => setDraft({ ...draft, kcal: Number(e.target.value) || 0 })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Protein (g)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={draft.protein}
                          onChange={(e) => setDraft({ ...draft, protein: Number(e.target.value) || 0 })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm font-semibold text-emerald-600 dark:text-emerald-400"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">KH (g)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={draft.carbs}
                          onChange={(e) => setDraft({ ...draft, carbs: Number(e.target.value) || 0 })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Fett (g)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={draft.fat}
                          onChange={(e) => setDraft({ ...draft, fat: Number(e.target.value) || 0 })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteMeal(m.id);
                          cancelEdit();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-xs font-bold"
                      >
                        🗑️ Eintrag löschen
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="px-3.5 py-1.5 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-bold"
                        >
                          Abbrechen
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          ✅ Speichern
                        </button>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                <td className="px-4 py-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {m.mealSlot}
                </td>
                <td className="px-4 py-2.5 font-medium">{m.name}</td>
                <td className="px-4 py-2.5 text-gray-500 dark:text-gray-400">{m.amountLabel}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{m.kcal}</td>
                <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                  {m.protein}g
                </td>
                <td className="px-4 py-2.5 text-right">{m.carbs}g</td>
                <td className="px-4 py-2.5 text-right">{m.fat}g</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                  <button
                    type="button"
                    onClick={() => startEdit(m)}
                    className="px-2.5 py-1 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-semibold text-xs transition"
                    title="Portion & Mahlzeit bearbeiten"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMeal(m.id)}
                    className="px-2 py-1 rounded-md bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/40 dark:text-red-300 font-semibold text-xs transition"
                    title="Eintrag löschen"
                  >
                    🗑️
                  </button>
                </td>
              </tr>
            )
          )}
        </tbody>
        <tfoot className="bg-gray-100 dark:bg-gray-900/70 font-bold text-gray-900 dark:text-white">
          <tr>
            <td colSpan="3" className="px-4 py-3">
              Summe vs. Tagesziel ({targets.kcal} kcal)
            </td>
            <td className="px-4 py-3 text-right">
              {totals.kcal} ({deltaKcal >= 0 ? `+${deltaKcal}` : deltaKcal})
            </td>
            <td className="px-4 py-3 text-right text-emerald-600 dark:text-emerald-400">
              {totals.protein}g / {targets.protein}g
            </td>
            <td className="px-4 py-3 text-right">
              {totals.carbs}g / {targets.carbs}g
            </td>
            <td className="px-4 py-3 text-right">
              {totals.fat}g / {targets.fat}g
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default MealTable;
