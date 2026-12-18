/**
 * Lean-Body-Transformation TDEE & Metabolism Engine
 * Implements FFM, Katch-McArdle, Cunningham, averaged athletic BMR,
 * raw PAL vs. calibrated Real-World TDEE, NEAT step-coupling, and insulin sensitivity check.
 */

export const DEFAULT_BIOMETRICS = {
  weight: 81.5,
  bfPct: 11.3,
  height: 183,
  age: 32,
  smm: 35.49,
  stepsBaseline: 10000,
  workoutMin: 45,
  trainingDaysPerWeek: 3,
  somatotypeId: 'meso_endomorph',
  useCalibratedTdee: true,
  calibratedTdeeRest: 2350,
  calibratedTdeeTrain: 2650,
  palRest: 1.375,
  palTrain: 1.575,
};

/**
 * Fettfreie Masse (FFM / LBM) = weight * (1 - bf_pct / 100)
 */
export const calculateFFM = (weight, bfPct) => {
  const w = Number(weight) || 0;
  const bf = Number(bfPct);
  if (w <= 0) return 0;
  if (Number.isNaN(bf) || bf <= 0 || bf >= 70) return w * 0.85;
  return Number((w * (1 - bf / 100)).toFixed(2));
};

/**
 * Athletic averaged BMR: (Katch-McArdle + Cunningham) / 2
 * Also computes Mifflin-St. Jeor for comparison / fallback.
 */
export const calculateBMR = (biometrics = DEFAULT_BIOMETRICS) => {
  const weight = Number(biometrics.weight) || DEFAULT_BIOMETRICS.weight;
  const bfPct = Number(biometrics.bfPct);
  const height = Number(biometrics.height) || DEFAULT_BIOMETRICS.height;
  const age = Number(biometrics.age) || DEFAULT_BIOMETRICS.age;

  const mifflin = Math.round(10 * weight + 6.25 * height - 5 * age + 5);

  if (Number.isNaN(bfPct) || bfPct <= 0) {
    return {
      ffm: null,
      katchMcArdle: null,
      cunningham: null,
      mifflin,
      bmrAvg: mifflin,
      method: 'Mifflin-St. Jeor (Fallback ohne KFA)',
    };
  }

  const ffm = calculateFFM(weight, bfPct);
  const katchMcArdle = Math.round(370 + 21.6 * ffm);
  const cunningham = Math.round(500 + 22 * ffm);
  const bmrAvg = Math.round((katchMcArdle + cunningham) / 2);

  return {
    ffm,
    katchMcArdle,
    cunningham,
    mifflin,
    bmrAvg,
    method: 'Katch-McArdle + Cunningham (Ø Athletik)',
  };
};

/**
 * Calculate Raw PAL TDEE, Calibrated Real-World TDEE, NEAT adjustment,
 * relative SMM ratio, and Insulin Sensitivity profile.
 */
export const calculateTDEE = (biometrics = DEFAULT_BIOMETRICS, dailySteps = null) => {
  const merged = { ...DEFAULT_BIOMETRICS, ...biometrics };
  const bmrData = calculateBMR(merged);

  const palRest = Number(merged.palRest) || 1.375;
  const palTrain = Number(merged.palTrain) || 1.575;
  const trainingDays = Math.min(7, Math.max(0, Number(merged.trainingDaysPerWeek) || 3));
  const restDays = 7 - trainingDays;

  const rawTdeeRest = Math.round(bmrData.bmrAvg * palRest);
  const rawTdeeTrain = Math.round(bmrData.bmrAvg * palTrain);
  const rawWeeklyAvg = Math.round((rawTdeeTrain * trainingDays + rawTdeeRest * restDays) / 7);

  // Calibrated Real-World TDEE (default: 2350 rest / 2650 train for reference user, scaled if custom disabled)
  const baseRest = merged.useCalibratedTdee
    ? Number(merged.calibratedTdeeRest) || 2350
    : rawTdeeRest;
  const baseTrain = merged.useCalibratedTdee
    ? Number(merged.calibratedTdeeTrain) || 2650
    : rawTdeeTrain;

  // NEAT Step-Coupling: anchored at 10,000 steps reference (~40 kcal per 1,000 steps above/below 10k)
  const REFERENCE_STEPS = 10000;
  const stepsBaseline = Number(merged.stepsBaseline) || REFERENCE_STEPS;
  const steps = dailySteps !== null && dailySteps !== undefined ? Number(dailySteps) : stepsBaseline;
  const neatDeltaKcal = Math.round(((steps - REFERENCE_STEPS) / 1000) * 40);
  const stepDeficit = Math.max(0, stepsBaseline - steps);
  const neatPenaltyKcal = Math.round((stepDeficit / 1000) * 40);
  const neatBelowBaseline = steps < stepsBaseline;

  const effectiveRest = Math.max(bmrData.bmrAvg, baseRest + neatDeltaKcal);
  const effectiveTrain = Math.max(bmrData.bmrAvg, baseTrain + neatDeltaKcal);
  const weeklyAvg = Math.round((effectiveTrain * trainingDays + effectiveRest * restDays) / 7);

  // Metabolic / Insulin Sensitivity Modifier (low BF ~11% and high relative SMM > 43%)
  const relativeSmmPct =
    merged.weight > 0 && merged.smm > 0
      ? Number(((merged.smm / merged.weight) * 100).toFixed(1))
      : null;

  const highInsulinSensitivity =
    merged.bfPct <= 12.5 && relativeSmmPct !== null && relativeSmmPct > 43.0;

  return {
    ...bmrData,
    palRest,
    palTrain,
    rawTdeeRest,
    rawTdeeTrain,
    rawWeeklyAvg,
    tdeeRest: effectiveRest,
    tdeeTrain: effectiveTrain,
    tdeeWeeklyAvg: weeklyAvg,
    baseCalibratedRest: baseRest,
    baseCalibratedTrain: baseTrain,
    steps,
    stepsBaseline,
    neatBelowBaseline,
    neatPenaltyKcal,
    neatDeltaKcal,
    relativeSmmPct,
    highInsulinSensitivity,
  };
};
