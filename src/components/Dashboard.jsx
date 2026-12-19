import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { aggregateDay } from '../utils/progressAggregator';
import { evaluateCoachingRules, getPhaseDayCount, PHASES } from '../utils/coachingEngine';
import MealTable from './MealTable';
import NumericInput from './NumericInput';
import { fmtDe } from '../utils/formatters';

const MacroBar = ({ label, current, target, unit, colorClass }) => {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const remaining = Number((target - current).toFixed(1));
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex justify-between items-baseline mb-1">
        <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">{label}</span>
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {remaining >= 0 ? `noch ${fmtDe(remaining)} ${unit}` : `${fmtDe(Math.abs(remaining))} ${unit} über Ziel`}
        </span>
      </div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
        {fmtDe(current)} <span className="text-sm font-normal text-gray-500">/ {fmtDe(target)} {unit}</span>
      </div>
      <div className="w-full h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

const Dashboard = () => {
  const {
    selectedDate,
    dailyLogs,
    biometrics,
    phaseConfig,
    updateDayMeta,
    addMealEntry,
    updateMealEntry,
    deleteMealEntry,
    restoreMealEntry,
    updatePhaseConfig,
    openLogger,
  } = useApp();

  const daySummary = useMemo(
    () => aggregateDay(selectedDate, dailyLogs, biometrics, phaseConfig),
    [selectedDate, dailyLogs, biometrics, phaseConfig]
  );

  const phaseInfo = PHASES[phaseConfig.phase] || PHASES.cut;
  const phaseDay = getPhaseDayCount(phaseConfig.startDate, selectedDate);

  const alerts = useMemo(
    () =>
      evaluateCoachingRules({
        biometrics,
        phaseConfig,
        todayTotals: daySummary.totals,
        todayTargets: daySummary.targets,
        todaySteps: daySummary.steps,
        dateKey: selectedDate,
      }),
    [biometrics, phaseConfig, daySummary, selectedDate]
  );

  const alertStyles = {
    success: 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-900/30 dark:border-emerald-700 dark:text-emerald-200',
    warning: 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-900/30 dark:border-amber-700 dark:text-amber-200',
    danger: 'bg-red-50 border-red-300 text-red-900 dark:bg-red-900/30 dark:border-red-700 dark:text-red-200',
    info: 'bg-blue-50 border-blue-300 text-blue-900 dark:bg-blue-900/30 dark:border-blue-700 dark:text-blue-200',
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Top Status Bar: Phase, Day Type Toggle, NEAT Steps */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${phaseInfo.badgeColor}`}>
              {phaseInfo.name}
            </span>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Tag {phaseDay}{phaseInfo.maxDays ? ` / ${phaseInfo.maxDays}` : ''}
            </span>
            {daySummary.targets.highTefActive && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
                High-TEF aktiv
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1.5">
            Tages-TDEE: <strong>{daySummary.targets.tdeeForDay} kcal</strong> • Geplantes Delta:{' '}
            <strong>{daySummary.targets.plannedDelta >= 0 ? `+${daySummary.targets.plannedDelta}` : daySummary.targets.plannedDelta} kcal</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Training Day / Rest Day Toggle */}
          <div className="flex rounded-lg overflow-hidden border border-gray-300 dark:border-gray-600">
            <button
              type="button"
              onClick={() => updateDayMeta(selectedDate, { isTrainingDay: false })}
              className={`px-3 py-1.5 text-sm font-semibold transition ${
                !daySummary.isTrainingDay
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              🛌 Restday
            </button>
            <button
              type="button"
              onClick={() => updateDayMeta(selectedDate, { isTrainingDay: true })}
              className={`px-3 py-1.5 text-sm font-semibold transition ${
                daySummary.isTrainingDay
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              🏋️ Trainingstag
            </button>
          </div>

          {/* NEAT Steps */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Schritte (NEAT):
            </label>
            <NumericInput
              allowDecimal={false}
              min={0}
              max={100000}
              fallbackValue={0}
              ariaLabel="Schritte (NEAT)"
              value={daySummary.steps}
              onChange={(val) => updateDayMeta(selectedDate, { steps: Math.max(0, Math.round(val) || 0) })}
              className="w-24 px-2.5 py-1.5 rounded-md text-sm font-semibold bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
          </div>
        </div>
      </div>

      {/* Live Macro & Calorie Budget Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MacroBar
          label="Kalorien (Budget)"
          current={daySummary.totals.kcal}
          target={daySummary.targets.kcal}
          unit="kcal"
          colorClass={daySummary.remainingKcal < 0 ? 'bg-red-500' : 'bg-blue-600'}
        />
        <MacroBar
          label="Protein"
          current={daySummary.totals.protein}
          target={daySummary.targets.protein}
          unit="g"
          colorClass="bg-emerald-500"
        />
        <MacroBar
          label="Kohlenhydrate"
          current={daySummary.totals.carbs}
          target={daySummary.targets.carbs}
          unit="g"
          colorClass="bg-amber-500"
        />
        <MacroBar
          label="Fett"
          current={daySummary.totals.fat}
          target={daySummary.targets.fat}
          unit="g"
          colorClass="bg-purple-500"
        />
      </div>

      {/* Coaching Engine Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Coaching-Engine Hinweise
          </h2>
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${alertStyles[alert.type] || alertStyles.info}`}
            >
              <div>
                <div className="font-bold text-sm">{alert.title}</div>
                <p className="text-sm opacity-90 mt-0.5">{alert.message}</p>
              </div>
              <div className="flex gap-2">
                {alert.quickFiller && (
                  <button
                    type="button"
                    onClick={() => addMealEntry(selectedDate, alert.quickFiller)}
                    className="px-3 py-1.5 rounded-md text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition"
                  >
                    + Filler jetzt loggen
                  </button>
                )}
                {alert.recommendedPhase && (
                  <button
                    type="button"
                    onClick={() =>
                      updatePhaseConfig({
                        phase: alert.recommendedPhase,
                        startDate: selectedDate,
                      })
                    }
                    className="px-3 py-1.5 rounded-md text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition"
                  >
                    Phase auf {PHASES[alert.recommendedPhase]?.shortName} wechseln
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Today's Meals Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Geloggte Lebensmittel ({selectedDate})
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openLogger('voice')}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1.5"
            >
              <span>🎤</span>
              <span>Voice loggen</span>
            </button>
            <button
              type="button"
              onClick={() => openLogger('off')}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition"
            >
              + Lebensmittel hinzufügen
            </button>
          </div>
        </div>

        <MealTable
          meals={daySummary.meals}
          totals={daySummary.totals}
          targets={daySummary.targets}
          deltaKcal={daySummary.deltaKcal}
          onUpdateMeal={(mealId, updates) => updateMealEntry(selectedDate, mealId, updates)}
          onDeleteMeal={(mealId) => deleteMealEntry(selectedDate, mealId)}
          onRestoreMeal={(meal) => restoreMealEntry(selectedDate, meal)}
          emptyMessage={`Noch keine Mahlzeiten für ${selectedDate} geloggt. Nutze 🎤 Voice loggen oder + Lebensmittel hinzufügen.`}
        />
      </div>
    </div>
  );
};

export default Dashboard;
