import { useState } from 'react';
import { scaleMealPortion } from '../utils/coachingEngine';
import { fmtDe } from '../utils/formatters';
import { useToast } from '../context/ToastContext';
import NumericInput from './NumericInput';

const MEAL_SLOTS = ['Frühstück', 'Mittagessen', 'Pre-Workout', 'Post-Workout', 'Abendessen', 'Snack'];

const extractGrams = (meal) => {
  if (Number(meal?.grams) > 0) return Number(meal.grams);
  const match = String(meal?.amountLabel || '').match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramm)\b/i);
  return match ? Number(match[1].replace(',', '.')) : '';
};

const MealTable = ({
  meals = [],
  totals,
  targets,
  deltaKcal,
  onUpdateMeal,
  onDeleteMeal,
  onRestoreMeal,
  emptyMessage = 'Noch keine Mahlzeiten für diesen Tag geloggt.',
}) => {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState(null);
  const [baseMeal, setBaseMeal] = useState(null);
  const [draft, setDraft] = useState(null);

  const hasBaseGrams = Boolean(baseMeal && Number(extractGrams(baseMeal)) > 0);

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
      if (scaled.scalingSkipped) {
        setDraft({
          ...draft,
          gramsInput: val,
          grams: null,
          scalingSkipped: true,
        });
        return;
      }
      setDraft({
        ...draft,
        grams: scaled.grams,
        gramsInput: val,
        amountLabel: scaled.amountLabel,
        kcal: scaled.kcal,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
        scalingSkipped: false,
      });
    } else {
      // No base grams available: do NOT overwrite amountLabel without scaling macros
      setDraft({
        ...draft,
        gramsInput: val,
        grams: num > 0 ? num : null,
        scalingSkipped: true,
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
      ...(scaled.baseAmountLabel ? { baseAmountLabel: scaled.baseAmountLabel } : {}),
      kcal: scaled.kcal,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
      scalingSkipped: false,
    });
  };

  const handleDelete = (meal) => {
    onDeleteMeal(meal.id);
    showToast(`„${meal.name}“ gelöscht.`, {
      type: 'info',
      actionLabel: onRestoreMeal ? 'Rückgängig' : null,
      onAction: onRestoreMeal ? () => onRestoreMeal(meal) : null,
    });
  };

  const saveEdit = () => {
    if (!draft || !editingId) return;
    onUpdateMeal(editingId, {
      mealSlot: draft.mealSlot,
      name: draft.name,
      amountLabel: draft.amountLabel,
      ...(draft.baseAmountLabel ? { baseAmountLabel: draft.baseAmountLabel } : {}),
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
                            {fmtDe(f)}×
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
                          Gramm {hasBaseGrams ? '(skaliert Makros)' : '(kein Basisgewicht)'}
                        </label>
                        <NumericInput
                          min={1}
                          max={5000}
                          allowDecimal={false}
                          placeholder="z. B. 250"
                          value={draft.gramsInput}
                          onChange={handleGramsChange}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-blue-400 dark:border-blue-500 text-sm font-semibold"
                        />
                        {(!hasBaseGrams || draft.scalingSkipped) && (
                          <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300 leading-tight">
                            ℹ️ Ohne Basisgewicht (z. B. Rezept-Portion) skaliert Gramm die Makros nicht. Nutze die Schnell-Skalierung (0,5×–2×) oder passe Makros direkt an.
                          </p>
                        )}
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
                        <NumericInput
                          allowDecimal={false}
                          min={0}
                          max={10000}
                          fallbackValue={0}
                          value={draft.kcal}
                          onChange={(val) => setDraft({ ...draft, kcal: val })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Protein (g)</label>
                        <NumericInput
                          min={0}
                          max={1000}
                          fallbackValue={0}
                          value={draft.protein}
                          onChange={(val) => setDraft({ ...draft, protein: val })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm font-semibold text-emerald-600 dark:text-emerald-400"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">KH (g)</label>
                        <NumericInput
                          min={0}
                          max={1500}
                          fallbackValue={0}
                          value={draft.carbs}
                          onChange={(val) => setDraft({ ...draft, carbs: val })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Fett (g)</label>
                        <NumericInput
                          min={0}
                          max={1000}
                          fallbackValue={0}
                          value={draft.fat}
                          onChange={(val) => setDraft({ ...draft, fat: val })}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleDelete(m);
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
                <td className="px-4 py-2.5 text-right font-semibold">{fmtDe(m.kcal)}</td>
                <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                  {fmtDe(m.protein)}g
                </td>
                <td className="px-4 py-2.5 text-right">{fmtDe(m.carbs)}g</td>
                <td className="px-4 py-2.5 text-right">{fmtDe(m.fat)}g</td>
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
                    onClick={() => handleDelete(m)}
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
              Summe vs. Tagesziel ({fmtDe(targets.kcal)} kcal)
            </td>
            <td className="px-4 py-3 text-right">
              {fmtDe(totals.kcal)} ({deltaKcal >= 0 ? `+${fmtDe(deltaKcal)}` : fmtDe(deltaKcal)})
            </td>
            <td className="px-4 py-3 text-right text-emerald-600 dark:text-emerald-400">
              {fmtDe(totals.protein)}g / {fmtDe(targets.protein)}g
            </td>
            <td className="px-4 py-3 text-right">
              {fmtDe(totals.carbs)}g / {fmtDe(targets.carbs)}g
            </td>
            <td className="px-4 py-3 text-right">
              {fmtDe(totals.fat)}g / {fmtDe(targets.fat)}g
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default MealTable;
