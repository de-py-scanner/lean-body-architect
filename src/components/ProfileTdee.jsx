import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { calculateTDEE } from '../utils/tdeeEngine';
import {
  PHASES,
  calculateDailyTargets,
} from '../utils/coachingEngine';
import { getAllSomatotypes } from '../utils/somatotypes';
import { getLocalDateKey } from '../utils/dateUtils';
import { fmtDe } from '../utils/formatters';
import NumericInput from './NumericInput';

const ProfileTdee = () => {
  const {
    biometrics,
    phaseConfig,
    secaLogs,
    updateBiometrics,
    updatePhaseConfig,
    addSecaMeasurement,
    deleteSecaMeasurement,
    restoreSecaMeasurement,
  } = useApp();
  const { showToast } = useToast();

  const [secaForm, setSecaForm] = useState({
    date: getLocalDateKey(),
    weight: biometrics.weight,
    bfPct: biometrics.bfPct,
    smm: biometrics.smm,
    notes: '',
  });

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
    showToast('✅ Seca-Messung gespeichert & Biometrie aktualisiert.', { type: 'success' });
  };

  const handleLoadCurrentBiometrics = () => {
    setSecaForm((prev) => ({
      ...prev,
      weight: biometrics.weight,
      bfPct: biometrics.bfPct,
      smm: biometrics.smm,
    }));
    showToast('ℹ️ Aktuelle Biometrie-Werte ins Seca-Formular übernommen.', { type: 'info' });
  };

  const handleDeleteSeca = (entry) => {
    deleteSecaMeasurement(entry.id);
    showToast(`Seca-Messung vom ${entry.date} gelöscht.`, {
      type: 'info',
      actionLabel: 'Rückgängig',
      onAction: () => restoreSecaMeasurement(entry),
    });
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
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{fmtDe(tdee.ffm)} kg</div>
            <div className="text-xs text-gray-400">Rel. SMM: {fmtDe(tdee.relativeSmmPct)}%</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">BMR Ø (KM + Cunn)</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{tdee.bmrAvg} kcal</div>
            <div className="text-xs text-gray-400">KM: {tdee.katchMcArdle} | Cunn: {tdee.cunningham}</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">Restday TDEE</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{tdee.tdeeRest} kcal</div>
            <div className="text-xs text-gray-400">Roh-PAL ({fmtDe(tdee.palRest)}): {tdee.rawTdeeRest} kcal</div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500 uppercase font-semibold">Trainingstag TDEE</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{tdee.tdeeTrain} kcal</div>
            <div className="text-xs text-gray-400">Roh-PAL ({fmtDe(tdee.palTrain)}): {tdee.rawTdeeTrain} kcal</div>
          </div>
        </div>

        {/* Biometrics Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Gewicht (kg)</label>
            <NumericInput
              value={biometrics.weight}
              min={30}
              max={250}
              onChange={(val) => updateBiometrics({ weight: val })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">KFA (%)</label>
            <NumericInput
              value={biometrics.bfPct}
              min={3}
              max={60}
              onChange={(val) => updateBiometrics({ bfPct: val })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">SMM (kg)</label>
            <NumericInput
              value={biometrics.smm}
              min={10}
              max={100}
              onChange={(val) => updateBiometrics({ smm: val })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Größe (cm)</label>
            <NumericInput
              value={biometrics.height}
              allowDecimal={false}
              min={120}
              max={230}
              onChange={(val) => updateBiometrics({ height: val })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">NEAT Baseline</label>
            <NumericInput
              value={biometrics.stepsBaseline}
              allowDecimal={false}
              min={1000}
              max={40000}
              fallbackValue={10000}
              onChange={(val) => updateBiometrics({ stepsBaseline: val })}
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
              <NumericInput
                value={biometrics.calibratedTdeeRest}
                allowDecimal={false}
                min={1000}
                max={6000}
                fallbackValue={2350}
                onChange={(val) => updateBiometrics({ calibratedTdeeRest: val })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Kalibrierter Trainingstag-TDEE (kcal)
              </label>
              <NumericInput
                value={biometrics.calibratedTdeeTrain}
                allowDecimal={false}
                min={1000}
                max={7000}
                fallbackValue={2650}
                onChange={(val) => updateBiometrics({ calibratedTdeeTrain: val })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Phase & Macro Config */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Body-Recomposition Phase &amp; Makros
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.values(PHASES).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => updatePhaseConfig({ phase: p.id, startDate: getLocalDateKey() })}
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

        {/* Macro Mode Switcher: Standard vs. Carb Cycling */}
        <div className="pt-2 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Makro-Verteilungsmodus
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updatePhaseConfig({ macroMode: 'standard' })}
              className={`p-3.5 rounded-xl text-left border-2 transition ${
                (phaseConfig.macroMode || 'carb_cycling') === 'standard'
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-900/25'
                  : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
              }`}
            >
              <div className="font-bold text-sm text-gray-900 dark:text-white">
                📊 Standard (Konstante Makros)
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Protein fix, Fett konstant an allen Tagen, Restkalorien als Kohlenhydrate.
              </div>
            </button>
            <button
              type="button"
              onClick={() => updatePhaseConfig({ macroMode: 'carb_cycling' })}
              className={`p-3.5 rounded-xl text-left border-2 transition ${
                (phaseConfig.macroMode || 'carb_cycling') === 'carb_cycling'
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-900/25'
                  : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
              }`}
            >
              <div className="font-bold text-sm text-gray-900 dark:text-white">
                🔄 Carb Cycling (Powerhouse)
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Protein fix • <strong>Trainingstag:</strong> weniger Fett, mehr KH • <strong>Restday:</strong> mehr Fett, weniger KH.
              </div>
            </button>
          </div>
        </div>

        {(phaseConfig.macroMode || 'carb_cycling') === 'carb_cycling' ? (
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-600 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-3 text-emerald-700 dark:text-emerald-300">
                    🏋️ Trainingstag ({trainTargets.kcal} kcal)
                  </th>
                  <th className="px-4 py-3 text-amber-700 dark:text-amber-300">
                    🛌 Restday ({restTargets.kcal} kcal)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
                <tr>
                  <td className="px-4 py-3">
                    <span className="font-bold">Protein: {trainTargets.protein} g</span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((trainTargets.protein * 4) / Math.max(1, trainTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold">Protein: {restTargets.protein} g</span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((restTargets.protein * 4) / Math.max(1, restTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                </tr>
                <tr className="bg-blue-50/30 dark:bg-blue-900/10">
                  <td className="px-4 py-3">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      Kohlenhydrate (High Carb): {trainTargets.carbs} g
                    </span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((trainTargets.carbs * 4) / Math.max(1, trainTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      Fett (High Fat): {restTargets.fat} g
                    </span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((restTargets.fat * 9) / Math.max(1, restTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3">
                    <span className="font-bold">Fett (Low Fat): {trainTargets.fat} g</span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((trainTargets.fat * 9) / Math.max(1, trainTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold">Kohlenhydrate (Low Carb): {restTargets.carbs} g</span>{' '}
                    <span className="text-xs text-gray-500">
                      ({Math.round(((restTargets.carbs * 4) / Math.max(1, restTargets.kcal)) * 100)}%)
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
              <div className="font-bold text-gray-900 dark:text-white">🛌 Restday Ziel-Budget</div>
              <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                <strong>{restTargets.kcal} kcal</strong> | P: <strong>{restTargets.protein}g</strong> ({Math.round(((restTargets.protein * 4) / Math.max(1, restTargets.kcal)) * 100)}%) | KH: <strong>{restTargets.carbs}g</strong> ({Math.round(((restTargets.carbs * 4) / Math.max(1, restTargets.kcal)) * 100)}%) | F: <strong>{restTargets.fat}g</strong> ({Math.round(((restTargets.fat * 9) / Math.max(1, restTargets.kcal)) * 100)}%)
              </div>
            </div>
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
              <div className="font-bold text-gray-900 dark:text-white">🏋️ Trainingstag Ziel-Budget</div>
              <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                <strong>{trainTargets.kcal} kcal</strong> | P: <strong>{trainTargets.protein}g</strong> ({Math.round(((trainTargets.protein * 4) / Math.max(1, trainTargets.kcal)) * 100)}%) | KH: <strong>{trainTargets.carbs}g</strong> ({Math.round(((trainTargets.carbs * 4) / Math.max(1, trainTargets.kcal)) * 100)}%) | F: <strong>{trainTargets.fat}g</strong> ({Math.round(((trainTargets.fat * 9) / Math.max(1, trainTargets.kcal)) * 100)}%)
              </div>
            </div>
          </div>
        )}

        {/* Transparent Calculation Breakdown */}
        <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 space-y-2 text-xs text-gray-700 dark:text-gray-200">
          <div className="font-bold text-blue-900 dark:text-blue-200 text-sm">
            📐 Rechenweg &amp; Prozent-Aufschlüsselung
          </div>
          <ul className="space-y-1 list-disc list-inside">
            <li>
              <strong>FFM:</strong> {fmtDe(biometrics.weight)} kg × (1 − {fmtDe(biometrics.bfPct)}%) = <strong>{fmtDe(tdee.ffm)} kg</strong> • <strong>Rel. SMM:</strong> {fmtDe(biometrics.smm)} / {fmtDe(biometrics.weight)} = <strong>{fmtDe(tdee.relativeSmmPct)}%</strong>
            </li>
            <li>
              <strong>BMR Ø:</strong> (Katch-McArdle {tdee.katchMcArdle} + Cunningham {tdee.cunningham}) / 2 = <strong>{tdee.bmrAvg} kcal</strong>
            </li>
            <li>
              <strong>Restday-TDEE ({tdee.tdeeRest} kcal):</strong> Erhaltungskalorien am Ruhetag (inkl. {biometrics.stepsBaseline.toLocaleString('de-DE')} Schritte NEAT). Entspricht <strong>{Math.round((tdee.tdeeRest / Math.max(1, tdee.rawTdeeRest)) * 100)}%</strong> des Roh-PAL-Werts ({tdee.bmrAvg} × {fmtDe(tdee.palRest)} = {tdee.rawTdeeRest} kcal).
            </li>
            <li>
              <strong>Trainingstag-TDEE ({tdee.tdeeTrain} kcal):</strong> Restday-TDEE <strong>+{tdee.tdeeTrain - tdee.tdeeRest} kcal (+{fmtDe(((tdee.tdeeTrain - tdee.tdeeRest) / Math.max(1, tdee.tdeeRest) * 100).toFixed(1))}%)</strong> durch Krafttraining (Roh-PAL: {tdee.bmrAvg} × {fmtDe(tdee.palTrain)} = {tdee.rawTdeeTrain} kcal).
            </li>
          </ul>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Seca-Körperanalyse Verlauf</h2>
          <button
            type="button"
            onClick={handleLoadCurrentBiometrics}
            className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 text-xs font-semibold transition"
          >
            ↻ Aktuelle Werte übernehmen
          </button>
        </div>
        <form onSubmit={handleSecaSubmit} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            type="date"
            value={secaForm.date}
            onChange={(e) => setSecaForm({ ...secaForm, date: e.target.value })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm dark:[color-scheme:dark]"
          />
          <NumericInput
            required
            placeholder="Gewicht (kg)"
            min={30}
            max={250}
            value={secaForm.weight}
            onChange={(val) => setSecaForm({ ...secaForm, weight: val })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            required
            placeholder="KFA (%)"
            min={3}
            max={60}
            value={secaForm.bfPct}
            onChange={(val) => setSecaForm({ ...secaForm, bfPct: val })}
            className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <NumericInput
            required
            placeholder="SMM (kg)"
            min={10}
            max={100}
            value={secaForm.smm}
            onChange={(val) => setSecaForm({ ...secaForm, smm: val })}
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
                <th className="px-3 py-2 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
              {secaLogs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-3 py-5 text-center text-gray-500 dark:text-gray-400">
                    Noch keine Seca-Messungen geloggt.
                  </td>
                </tr>
              ) : (
                secaLogs.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2 font-semibold">{s.date}</td>
                    <td className="px-3 py-2 text-right">{fmtDe(s.weight)} kg</td>
                    <td className="px-3 py-2 text-right">{fmtDe(s.bfPct)} %</td>
                    <td className="px-3 py-2 text-right">{fmtDe(s.smm)} kg</td>
                    <td className="px-3 py-2 text-gray-500">{s.notes}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSeca(s)}
                        className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-xs font-semibold"
                        title="Messung löschen"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ProfileTdee;
