import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { calculateTDEE } from '../utils/tdeeEngine';
import {
  PHASES,
  calculateDailyTargets,
  validateCalorieDelta,
} from '../utils/coachingEngine';
import { getAllSomatotypes } from '../utils/somatotypes';

const ProfileTdee = () => {
  const {
    biometrics,
    phaseConfig,
    secaLogs,
    updateBiometrics,
    updatePhaseConfig,
    addSecaMeasurement,
  } = useApp();

  const [secaForm, setSecaForm] = useState({
    date: new Date().toISOString().split('T')[0],
    weight: biometrics.weight,
    bfPct: biometrics.bfPct,
    smm: biometrics.smm,
    notes: '',
  });

  const [deltaWarning, setDeltaWarning] = useState('');

  const tdee = useMemo(() => calculateTDEE(biometrics), [biometrics]);
  const restTargets = useMemo(
    () => calculateDailyTargets({ biometrics, phaseConfig, isTrainingDay: false }),
    [biometrics, phaseConfig]
  );
  const trainTargets = useMemo(
    () => calculateDailyTargets({ biometrics, phaseConfig, isTrainingDay: true }),
    [biometrics, phaseConfig]
  );

  const somatotypes = getAllSomatotypes();

  const handleSecaSubmit = (e) => {
    e.preventDefault();
    addSecaMeasurement(secaForm);
    setSecaForm((prev) => ({ ...prev, notes: '' }));
  };

  const handleCustomDeltaChange = (val) => {
    if (val === '') {
      setDeltaWarning('');
      updatePhaseConfig({ customDeltaKcal: null });
      return;
    }
    const num = Number(val);
    const check = validateCalorieDelta(num);
    if (!check.allowed) {
      setDeltaWarning(check.message);
      return;
    }
    setDeltaWarning('');
    updatePhaseConfig({ customDeltaKcal: num });
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* TDEE Engine Breakdown */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            TDEE- &amp; Stoffwechsel-Engine (Athletik-Kalibrierung)
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Gemittelter Grundumsatz aus Katch-McArdle &amp; Cunningham inkl. Roh-PAL vs. kalibriertem Real-World TDEE
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">Fettfreie Masse (FFM)</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{tdee.ffm} kg</div>
            <div className="text-xs text-gray-400">Rel. SMM: {tdee.relativeSmmPct ?? '—'}%</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">BMR Ø (KM + Cunn)</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{tdee.bmrAvg} kcal</div>
            <div className="text-xs text-gray-400">KM: {tdee.katchMcArdle} | Cunn: {tdee.cunningham}</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">Restday TDEE</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{tdee.tdeeRest} kcal</div>
            <div className="text-xs text-gray-400">Roh-PAL ({tdee.palRest}): {tdee.rawTdeeRest} kcal</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">Trainingstag TDEE</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{tdee.tdeeTrain} kcal</div>
            <div className="text-xs text-gray-400">Roh-PAL ({tdee.palTrain}): {tdee.rawTdeeTrain} kcal</div>
          </div>
        </div>

        {/* Biometrics Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Gewicht (kg)</label>
            <input
              type="number"
              step="0.1"
              value={biometrics.weight}
              onChange={(e) => updateBiometrics({ weight: Number(e.target.value) || 0 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">KFA (%)</label>
            <input
              type="number"
              step="0.1"
              value={biometrics.bfPct}
              onChange={(e) => updateBiometrics({ bfPct: Number(e.target.value) || 0 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">SMM (kg)</label>
            <input
              type="number"
              step="0.01"
              value={biometrics.smm}
              onChange={(e) => updateBiometrics({ smm: Number(e.target.value) || 0 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Größe (cm)</label>
            <input
              type="number"
              value={biometrics.height}
              onChange={(e) => updateBiometrics({ height: Number(e.target.value) || 0 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">NEAT Baseline</label>
            <input
              type="number"
              step="500"
              value={biometrics.stepsBaseline}
              onChange={(e) => updateBiometrics({ stepsBaseline: Number(e.target.value) || 10000 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Kalibrierung</label>
            <select
              value={biometrics.useCalibratedTdee ? 'calibrated' : 'raw'}
              onChange={(e) => updateBiometrics({ useCalibratedTdee: e.target.value === 'calibrated' })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            >
              <option value="calibrated">Real-World TDEE</option>
              <option value="raw">Roh-PAL Formel</option>
            </select>
          </div>
        </div>

        {biometrics.useCalibratedTdee && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Kalibrierter Restday-TDEE (kcal)
              </label>
              <input
                type="number"
                step="50"
                value={biometrics.calibratedTdeeRest}
                onChange={(e) => updateBiometrics({ calibratedTdeeRest: Number(e.target.value) || 2350 })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Kalibrierter Trainingstag-TDEE (kcal)
              </label>
              <input
                type="number"
                step="50"
                value={biometrics.calibratedTdeeTrain}
                onChange={(e) => updateBiometrics({ calibratedTdeeTrain: Number(e.target.value) || 2650 })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Phase & Macro-Priority Config */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Body-Recomposition Phase &amp; Makro-Prioritäten
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.values(PHASES).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => updatePhaseConfig({ phase: p.id, startDate: new Date().toISOString().split('T')[0] })}
              className={`p-4 rounded-xl text-left border-2 transition ${
                phaseConfig.phase === p.id
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-900/25'
                  : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
              }`}
            >
              <div className="font-bold text-gray-900 dark:text-white">{p.name}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Dauer: {p.durationLabel} • {p.expectedMonthlyKg}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Prio 1: Protein (g/kg, 2.0–2.2)
            </label>
            <input
              type="number"
              step="0.05"
              min="1.8"
              max="2.6"
              value={phaseConfig.proteinFactor}
              onChange={(e) => updatePhaseConfig({ proteinFactor: Number(e.target.value) || 2.15 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Prio 2: Fett Restday (g)
            </label>
            <input
              type="number"
              value={phaseConfig.fatGramsRest}
              onChange={(e) => updatePhaseConfig({ fatGramsRest: Number(e.target.value) || 75 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Prio 2: Fett Trainingstag (g)
            </label>
            <input
              type="number"
              value={phaseConfig.fatGramsTrain}
              onChange={(e) => updatePhaseConfig({ fatGramsTrain: Number(e.target.value) || 65 })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Custom Delta (optional, &lt; +500)
            </label>
            <input
              type="number"
              placeholder="Standard"
              value={phaseConfig.customDeltaKcal ?? ''}
              onChange={(e) => handleCustomDeltaChange(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
        </div>

        {deltaWarning && (
          <div className="p-3 rounded-lg bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200 text-sm font-semibold">
            ⛔ {deltaWarning}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="font-bold text-gray-900 dark:text-white">🛌 Restday Ziel-Budget</div>
            <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              <strong>{restTargets.kcal} kcal</strong> | P: <strong>{restTargets.protein}g</strong> | KH: <strong>{restTargets.carbs}g</strong> | F: <strong>{restTargets.fat}g</strong>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="font-bold text-gray-900 dark:text-white">🏋️ Trainingstag Ziel-Budget</div>
            <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              <strong>{trainTargets.kcal} kcal</strong> | P: <strong>{trainTargets.protein}g</strong> | KH: <strong>{trainTargets.carbs}g</strong> | F: <strong>{trainTargets.fat}g</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Somatotype Registry (v1 Powerhouse, v2+ Extensible) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Somatotyp-Profil (v1: Powerhouse • v2+: Alle Körpertypen)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {somatotypes.map((s) => (
            <div
              key={s.id}
              className={`p-4 rounded-xl border ${
                s.available
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-700 opacity-65'
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-gray-900 dark:text-white">{s.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200">
                  {s.version}
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-300 mt-1.5">{s.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Seca Measurement History */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Seca-Körperanalyse Verlauf</h2>
        <form onSubmit={handleSecaSubmit} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            type="date"
            value={secaForm.date}
            onChange={(e) => setSecaForm({ ...secaForm, date: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            required
            placeholder="Gewicht (kg)"
            value={secaForm.weight}
            onChange={(e) => setSecaForm({ ...secaForm, weight: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.1"
            required
            placeholder="KFA (%)"
            value={secaForm.bfPct}
            onChange={(e) => setSecaForm({ ...secaForm, bfPct: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="number"
            step="0.01"
            required
            placeholder="SMM (kg)"
            value={secaForm.smm}
            onChange={(e) => setSecaForm({ ...secaForm, smm: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            + Seca loggen
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
              <tr>
                <th className="px-3 py-2">Datum</th>
                <th className="px-3 py-2 text-right">Gewicht</th>
                <th className="px-3 py-2 text-right">KFA</th>
                <th className="px-3 py-2 text-right">SMM</th>
                <th className="px-3 py-2">Notizen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
              {secaLogs.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2 font-semibold">{s.date}</td>
                  <td className="px-3 py-2 text-right">{s.weight} kg</td>
                  <td className="px-3 py-2 text-right">{s.bfPct} %</td>
                  <td className="px-3 py-2 text-right">{s.smm} kg</td>
                  <td className="px-3 py-2 text-gray-500">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ProfileTdee;
