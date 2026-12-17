import { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { aggregateDay, aggregateWeek, aggregateYear } from '../utils/progressAggregator';

const ProgressView = () => {
  const { selectedDate, setSelectedDate, dailyLogs, biometrics, phaseConfig } = useApp();
  const [granularity, setGranularity] = useState('week'); // 'day' | 'week' | 'year'
  const [selectedYear, setSelectedYear] = useState(() => Number(selectedDate.slice(0, 4)));

  const dayData = useMemo(
    () => aggregateDay(selectedDate, dailyLogs, biometrics, phaseConfig),
    [selectedDate, dailyLogs, biometrics, phaseConfig]
  );

  const weekData = useMemo(
    () => aggregateWeek(selectedDate, dailyLogs, biometrics, phaseConfig),
    [selectedDate, dailyLogs, biometrics, phaseConfig]
  );

  const yearData = useMemo(
    () => aggregateYear(selectedYear, dailyLogs, biometrics, phaseConfig),
    [selectedYear, dailyLogs, biometrics, phaseConfig]
  );

  const formatDelta = (val) => {
    const sign = val > 0 ? '+' : '';
    return `${sign}${val} kcal`;
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Granularity Switcher */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Tabellarischer Progress vs. Kalorienbilanz
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Gegessene Lebensmittel &amp; Makros im direkten Soll-/Ist-Vergleich
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[
            { id: 'day', label: 'Pro Tag' },
            { id: 'week', label: 'Pro Woche' },
            { id: 'year', label: 'Pro Jahr' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setGranularity(item.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                granularity === item.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              {item.label}
            </button>
          ))}
          {granularity === 'year' && (
            <input
              type="number"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-24 px-3 py-2 rounded-lg text-sm font-semibold bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
          )}
        </div>
      </div>

      {/* VIEW 1: PRO TAG */}
      {granularity === 'day' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center flex-wrap gap-2">
            <div className="font-bold text-gray-900 dark:text-white">
              Tagesbilanz {dayData.date} ({dayData.isTrainingDay ? '🏋️ Trainingstag' : '🛌 Restday'})
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-300">
              Soll: <strong>{dayData.targets.kcal} kcal</strong> | Ist:{' '}
              <strong>{dayData.totals.kcal} kcal</strong> | Bilanz:{' '}
              <strong className={dayData.deltaKcal > 150 ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}>
                {formatDelta(dayData.deltaKcal)}
              </strong>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-3">Mahlzeit</th>
                  <th className="px-4 py-3">Lebensmittel</th>
                  <th className="px-4 py-3">Menge</th>
                  <th className="px-4 py-3 text-right">kcal</th>
                  <th className="px-4 py-3 text-right">Protein</th>
                  <th className="px-4 py-3 text-right">KH</th>
                  <th className="px-4 py-3 text-right">Fett</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
                {dayData.meals.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                      Keine Einträge für diesen Tag.
                    </td>
                  </tr>
                ) : (
                  dayData.meals.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 font-semibold text-blue-600 dark:text-blue-400">{m.mealSlot}</td>
                      <td className="px-4 py-2.5">{m.name}</td>
                      <td className="px-4 py-2.5 text-gray-500">{m.amountLabel}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{m.kcal}</td>
                      <td className="px-4 py-2.5 text-right">{m.protein}g</td>
                      <td className="px-4 py-2.5 text-right">{m.carbs}g</td>
                      <td className="px-4 py-2.5 text-right">{m.fat}g</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-gray-100 dark:bg-gray-900/70 font-bold text-gray-900 dark:text-white">
                <tr>
                  <td colSpan="3" className="px-4 py-3">Tages-Ist / Tages-Soll</td>
                  <td className="px-4 py-3 text-right">{dayData.totals.kcal} / {dayData.targets.kcal}</td>
                  <td className="px-4 py-3 text-right">{dayData.totals.protein}g / {dayData.targets.protein}g</td>
                  <td className="px-4 py-3 text-right">{dayData.totals.carbs}g / {dayData.targets.carbs}g</td>
                  <td className="px-4 py-3 text-right">{dayData.totals.fat}g / {dayData.targets.fat}g</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: PRO WOCHE */}
      {granularity === 'week' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="text-xs font-semibold text-gray-500 uppercase">Wochenschnitt Ist vs. Soll</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {weekData.avgKcal} / {weekData.avgTargetKcal} kcal
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {weekData.loggedDaysCount} von 7 Tagen geloggt ({weekData.startDate} – {weekData.endDate})
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="text-xs font-semibold text-gray-500 uppercase">Wochen-Bilanz (geloggte Tage)</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {formatDelta(weekData.weeklyDeltaLogged)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Ø {formatDelta(weekData.avgDeltaPerLoggedDay)} / Tag
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="text-xs font-semibold text-gray-500 uppercase">Wochen-Kompensation &amp; Protein</div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                Ø {weekData.avgProtein} g Protein
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {weekData.compensationOk
                  ? '✅ Im Zielkorridor (keine Folgetag-Korrektur nötig)'
                  : 'ℹ️ Achte auf Protein-Ziel & Wochen-Korridor'}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200 mb-3">
              Wochen-Chart: Ist-Kalorien vs. Ziel-Budget
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={weekData.days.map((d) => ({
                    name: d.date.slice(5),
                    Ist: d.totals.kcal,
                    Soll: d.targets.kcal,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Ist" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Soll" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
                  <tr>
                    <th className="px-4 py-3">Datum</th>
                    <th className="px-4 py-3">Typ</th>
                    <th className="px-4 py-3 text-right">Schritte</th>
                    <th className="px-4 py-3 text-right">Ist kcal</th>
                    <th className="px-4 py-3 text-right">Soll kcal</th>
                    <th className="px-4 py-3 text-right">Delta</th>
                    <th className="px-4 py-3 text-right">Protein</th>
                    <th className="px-4 py-3 text-right">KH</th>
                    <th className="px-4 py-3 text-right">Fett</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
                  {weekData.days.map((d) => (
                    <tr
                      key={d.date}
                      onClick={() => {
                        setSelectedDate(d.date);
                        setGranularity('day');
                      }}
                      className="cursor-pointer hover:bg-blue-50/50 dark:hover:bg-gray-700/40"
                    >
                      <td className="px-4 py-2.5 font-semibold text-blue-600 dark:text-blue-400">{d.date}</td>
                      <td className="px-4 py-2.5">{d.isTrainingDay ? '🏋️ Train' : '🛌 Rest'}</td>
                      <td className="px-4 py-2.5 text-right">{d.steps.toLocaleString('de-DE')}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{d.totals.kcal}</td>
                      <td className="px-4 py-2.5 text-right">{d.targets.kcal}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {d.hasEntries ? formatDelta(d.deltaKcal) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                        {d.totals.protein}g
                      </td>
                      <td className="px-4 py-2.5 text-right">{d.totals.carbs}g</td>
                      <td className="px-4 py-2.5 text-right">{d.totals.fat}g</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: PRO JAHR */}
      {granularity === 'year' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200 mb-3">
              Jahresübersicht {yearData.year}: Ø Kalorien Ist vs. Soll pro Monat
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={yearData.months.map((m) => ({
                    name: m.shortLabel,
                    'Ø Ist': m.avgKcal,
                    'Ø Soll': m.avgTargetKcal,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Ø Ist" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Ø Soll" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
                  <tr>
                    <th className="px-4 py-3">Monat</th>
                    <th className="px-4 py-3 text-right">Geloggte Tage</th>
                    <th className="px-4 py-3 text-right">Trainingstage</th>
                    <th className="px-4 py-3 text-right">Ø Ist kcal</th>
                    <th className="px-4 py-3 text-right">Ø Soll kcal</th>
                    <th className="px-4 py-3 text-right">Monats-Bilanz</th>
                    <th className="px-4 py-3 text-right">Ø Protein</th>
                    <th className="px-4 py-3 text-right">Ø KH</th>
                    <th className="px-4 py-3 text-right">Ø Fett</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
                  {yearData.months.map((m) => (
                    <tr key={m.monthIndex}>
                      <td className="px-4 py-2.5 font-semibold">{m.monthLabel}</td>
                      <td className="px-4 py-2.5 text-right">{m.loggedDays}</td>
                      <td className="px-4 py-2.5 text-right">{m.trainingDays}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{m.avgKcal || '—'}</td>
                      <td className="px-4 py-2.5 text-right">{m.avgTargetKcal || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {m.loggedDays ? formatDelta(m.deltaKcal) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                        {m.loggedDays ? `${m.avgProtein}g` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">{m.loggedDays ? `${m.avgCarbs}g` : '—'}</td>
                      <td className="px-4 py-2.5 text-right">{m.loggedDays ? `${m.avgFat}g` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-100 dark:bg-gray-900/70 font-bold text-gray-900 dark:text-white">
                  <tr>
                    <td className="px-4 py-3">Jahres-Gesamt ({yearData.year})</td>
                    <td className="px-4 py-3 text-right">{yearData.totalLoggedDays}</td>
                    <td className="px-4 py-3 text-right">—</td>
                    <td className="px-4 py-3 text-right">{yearData.avgKcalPerLoggedDay}</td>
                    <td className="px-4 py-3 text-right">{yearData.avgTargetPerLoggedDay}</td>
                    <td className="px-4 py-3 text-right">{formatDelta(yearData.totalDeltaKcal)}</td>
                    <td colSpan="3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgressView;
