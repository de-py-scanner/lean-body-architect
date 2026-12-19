/**
 * Body Recomposition Phase, Macro-Priority & Coaching Engine
 * Implements:
 * - Phases: lean_bulk, cut, mini_cut (with 28-day hard limit & >= +500 kcal block)
 * - Macro priorities: Prio 1 Protein (2.0-2.2 g/kg), Prio 2 Fat (0.7-1.0 g/kg), Prio 3 Carbs (rest calories)
 * - 5 If-Then Coaching Rules (Seca thresholds, Mini-Cut protection, Evening Protein-Gap filler, Meal-Prep division)
 * - Default macro/surplus bounds align with the active somatotype profile in ./somatotypes.js (v1.0: meso_endomorph)
 */

import { calculateTDEE } from './tdeeEngine';
import { getLocalDateKey } from './dateUtils';

export const PHASES = {
  lean_bulk: {
    id: 'lean_bulk',
    name: 'Lean Bulk (Kontrollierter Aufbau)',
    shortName: 'Lean Bulk',
    deltaRange: [250, 300],
    defaultDelta: 275,
    trainOffset: 450, // ~2800 kcal bei 2350 Rest-TDEE / 2650 Train-TDEE
    restOffset: -50,  // ~2300 kcal am Restday
    expectedMonthlyKg: '+0,5 bis +1,0 kg / Monat',
    durationLabel: '6–12 Monate',
    maxDays: null,
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  cut: {
    id: 'cut',
    name: 'Standard-Cut (60-Tage-Cut)',
    shortName: 'Cut',
    deltaRange: [-350, -200],
    defaultDelta: -275,
    trainOffset: -150, // ~2500 kcal am Trainingstag
    restOffset: -350,  // ~2000 kcal am Restday
    expectedMonthlyKg: 'Moderat, hoher Muskelerhalt',
    durationLabel: '~60 Tage',
    maxDays: 60,
    badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  },
  mini_cut: {
    id: 'mini_cut',
    name: 'Mini-Cut (4 Wochen / Pre-Urlaub)',
    shortName: 'Mini-Cut',
    deltaRange: [-700, -500],
    defaultDelta: -600,
    trainOffset: -500, // ~2150 kcal am Trainingstag
    restOffset: -500,  // ~1850 kcal am Restday
    expectedMonthlyKg: '-2,0 bis -2,5 kg reines Fett / 4 Wochen',
    durationLabel: 'Hart begrenzt: 28 Tage',
    maxDays: 28,
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
};

export const DEFAULT_PHASE_CONFIG = {
  phase: 'cut',
  macroMode: 'carb_cycling', // 'standard' | 'carb_cycling'
  startDate: getLocalDateKey(),
  customDeltaKcal: null,
  proteinFactor: 2.15, // 81.5 * 2.15 ≈ 175g
  fatGramsStandard: 70,
  fatGramsRest: 85,
  fatGramsTrain: 55,
  useManualTargets: false,
  manualTrainKcal: 2500,
  manualRestKcal: 2000,
};

/**
 * Validate surplus: blocks / flags aggressive bulk (>= +500 kcal/day)
 */
export const validateCalorieDelta = (deltaKcal) => {
  const delta = Number(deltaKcal) || 0;
  if (delta >= 500) {
    return {
      allowed: false,
      severity: 'error',
      message:
        'Aggressiver Bulk (>= +500 kcal/Tag) blockiert: Übersteigt die biologische Obergrenze der Muskelproteinsynthese und verschlechtert die Insulinsensitivität.',
    };
  }
  return { allowed: true, severity: 'ok', message: null };
};

const formatDeDecimal = (value) =>
  String(Number(Number(value).toFixed(2))).replace('.', ',');

/**
 * Calculate daily kcal & macro targets using the 3-level Macro Priority System
 */
export const calculateDailyTargets = ({
  biometrics,
  phaseConfig = DEFAULT_PHASE_CONFIG,
  isTrainingDay = false,
  steps = null,
}) => {
  const tdee = calculateTDEE(biometrics, steps);
  const phaseKey = phaseConfig.phase || 'cut';
  const phase = PHASES[phaseKey] || PHASES.cut;
  const weight = Number(biometrics?.weight) || 81.5;

  const hasCustomDelta =
    phaseConfig.customDeltaKcal !== null &&
    phaseConfig.customDeltaKcal !== undefined &&
    phaseConfig.customDeltaKcal !== '' &&
    !Number.isNaN(Number(phaseConfig.customDeltaKcal));
  const customDelta = hasCustomDelta ? Math.min(499, Number(phaseConfig.customDeltaKcal)) : null;

  let targetKcal;
  if (phaseConfig.useManualTargets) {
    targetKcal = isTrainingDay
      ? Number(phaseConfig.manualTrainKcal) || 2500
      : Number(phaseConfig.manualRestKcal) || 2000;
  } else if (customDelta !== null) {
    // Honor customDeltaKcal across all phases (clamped < +500 kcal/day to block aggressive bulk).
    // Applied symmetrically so customDelta = 0 gives exact maintenance on both rest and training days.
    targetKcal = isTrainingDay
      ? Math.round(tdee.tdeeTrain + customDelta)
      : Math.round(tdee.tdeeRest + customDelta);
  } else if (phaseKey === 'lean_bulk') {
    // Reference: Train ~2800, Rest ~2300 (calibrated to TDEE + default phase offsets)
    targetKcal = isTrainingDay
      ? Math.round(tdee.tdeeTrain + 150) // 2650 + 150 = 2800
      : Math.round(tdee.tdeeRest - 50);  // 2350 - 50 = 2300
  } else if (phaseKey === 'mini_cut') {
    // Reference: Train 2100-2200, Rest 1800-1900
    targetKcal = isTrainingDay
      ? Math.round(tdee.tdeeTrain - 500) // 2650 - 500 = 2150
      : Math.round(tdee.tdeeRest - 500); // 2350 - 500 = 1850
  } else {
    // Standard cut: Train ~2500, Rest ~2000
    targetKcal = isTrainingDay
      ? Math.round(tdee.tdeeTrain - 150) // 2650 - 150 = 2500
      : Math.round(tdee.tdeeRest - 350); // 2350 - 350 = 2000
  }

  // Priority 1: Protein (reference 2.0-2.2 g/kg, fixed regardless of training day).
  // In mini_cut enforce a hard floor of >= 2.0 g/kg; in other phases allow configured
  // proteinFactor down to 1.6 g/kg while still reporting proteinMin = 2.0 g/kg for coaching alerts.
  const rawProteinFactor = Number(phaseConfig.proteinFactor) || 2.15;
  const minFactor = phaseKey === 'mini_cut' ? 2.0 : 1.6;
  const effectiveProteinFactor = Math.max(minFactor, rawProteinFactor);
  const proteinMin = Math.round(weight * 2.0);
  const proteinTarget =
    phaseKey === 'mini_cut'
      ? Math.max(proteinMin, Math.round(weight * effectiveProteinFactor))
      : Math.round(weight * effectiveProteinFactor);
  const proteinMax = Math.round(weight * 2.27); // ~185g at 81.5kg

  // Priority 2: Fat (Standard: constant fat; Carb Cycling: lower fat on training days -> more carbs, higher fat on rest days -> fewer carbs)
  const macroMode = phaseConfig.macroMode || 'carb_cycling';
  const fatTarget =
    macroMode === 'standard'
      ? Number(phaseConfig.fatGramsStandard) || Math.round(weight * 0.85)
      : isTrainingDay
      ? Number(phaseConfig.fatGramsTrain) || Math.round(weight * 0.68)
      : Number(phaseConfig.fatGramsRest) || Math.round(weight * 1.04);

  // Priority 3: Carbs = Remaining calories
  const remainingCarbKcal = Math.max(0, targetKcal - proteinTarget * 4 - fatTarget * 9);
  const carbsTarget = Math.round(remainingCarbKcal / 4);

  const highTefActive = proteinTarget / weight >= 2.0;

  return {
    phase: phaseKey,
    macroMode,
    phaseName: phase.name,
    isTrainingDay,
    kcal: targetKcal,
    protein: proteinTarget,
    proteinMin,
    proteinMax,
    fat: fatTarget,
    carbs: carbsTarget,
    tdeeForDay: isTrainingDay ? tdee.tdeeTrain : tdee.tdeeRest,
    plannedDelta: targetKcal - (isTrainingDay ? tdee.tdeeTrain : tdee.tdeeRest),
    highTefActive,
    tdee,
  };
};

/**
 * Calculate current day number inside active phase
 */
export const getPhaseDayCount = (startDate, currentDate = getLocalDateKey()) => {
  if (!startDate) return 1;
  const start = new Date(`${startDate}T00:00:00`);
  const current = new Date(`${currentDate}T00:00:00`);
  const diffMs = current - start;
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, days);
};

/**
 * Meal-Prep Division Helper (Rule 5)
 * Explicitly divides total recipe macros by servings to avoid double-counting.
 */
export const calculateRecipePortion = (recipe, servingsEaten = 1) => {
  const totalServings = Math.max(1, Number(recipe.servings) || 1);
  const ratio = (Number(servingsEaten) || 1) / totalServings;
  return {
    kcal: Math.round((Number(recipe.totalKcal) || 0) * ratio),
    protein: Number(((Number(recipe.totalProtein) || 0) * ratio).toFixed(1)),
    carbs: Number(((Number(recipe.totalCarbs) || 0) * ratio).toFixed(1)),
    fat: Number(((Number(recipe.totalFat) || 0) * ratio).toFixed(1)),
    servingsEaten: Number(servingsEaten) || 1,
    totalServings,
  };
};

/**
 * Proportionally scale a logged meal entry by new grams or a multiplier factor
 */
export const scaleMealPortion = (meal, { newGrams = null, factor = null } = {}) => {
  const baseGrams =
    Number(meal.grams) ||
    (() => {
      const m = String(meal.amountLabel || '').match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramm)\b/i);
      return m ? Number(m[1].replace(',', '.')) : null;
    })();

  // Without base grams we cannot compute a gram ratio: keep original macros and label intact
  if (newGrams !== null && (!baseGrams || baseGrams <= 0)) {
    return {
      ...meal,
      grams: null,
      amountLabel: meal.amountLabel,
      scalingSkipped: true,
    };
  }

  let ratio = 1;
  let nextGrams = baseGrams;
  let nextAmountLabel = meal.amountLabel || '1 Portion';
  let nextBaseAmountLabel = meal.baseAmountLabel;

  if (newGrams !== null && baseGrams && baseGrams > 0) {
    const g = Math.max(1, Number(newGrams) || 1);
    ratio = g / baseGrams;
    nextGrams = Math.round(g);
    nextAmountLabel = `${nextGrams}g`;
  } else if (factor !== null && Number(factor) > 0) {
    ratio = Number(factor);
    if (baseGrams && baseGrams > 0) {
      nextGrams = Math.max(1, Math.round(baseGrams * ratio));
      nextAmountLabel = `${nextGrams}g`;
    } else {
      const currentLabel = String(meal.amountLabel || 'Portion');
      const wrappedMatch = currentLabel.match(/^(\d+(?:[.,]\d+)?)×\s*\((.*)\)$/);
      const prevFactor = wrappedMatch ? Number(wrappedMatch[1].replace(',', '.')) || 1 : 1;
      const cleanBaseLabel =
        meal.baseAmountLabel || (wrappedMatch ? wrappedMatch[2] : currentLabel);
      const totalFactor = Number((prevFactor * ratio).toFixed(2));
      nextBaseAmountLabel = cleanBaseLabel;
      nextAmountLabel =
        Math.abs(totalFactor - 1) < 0.001
          ? cleanBaseLabel
          : `${totalFactor}× (${cleanBaseLabel})`;
    }
  }

  const scaled = {
    ...meal,
    grams: nextGrams,
    amountLabel: nextAmountLabel,
    kcal: Math.round((Number(meal.kcal) || 0) * ratio),
    protein: Number(((Number(meal.protein) || 0) * ratio).toFixed(1)),
    carbs: Number(((Number(meal.carbs) || 0) * ratio).toFixed(1)),
    fat: Number(((Number(meal.fat) || 0) * ratio).toFixed(1)),
  };
  if (nextBaseAmountLabel !== undefined) {
    scaled.baseAmountLabel = nextBaseAmountLabel;
  }
  return scaled;
};

/**
 * Evaluate all 5 If-Then Coaching Rules for the Dashboard & Profile views
 */
export const evaluateCoachingRules = ({
  biometrics,
  phaseConfig,
  todayTotals,
  todayTargets,
  todaySteps,
  currentHour = new Date().getHours(),
  dateKey = getLocalDateKey(),
}) => {
  const alerts = [];
  const bfPct = Number(biometrics?.bfPct);
  const smm = Number(biometrics?.smm);
  const phase = phaseConfig?.phase || 'cut';
  const phaseDay = getPhaseDayCount(phaseConfig?.startDate, dateKey);

  // Rule 1: Phase switch recommendation on low BF + strong SMM (seca)
  if (!Number.isNaN(bfPct) && bfPct <= 11.5 && smm >= 35.0 && phase !== 'lean_bulk') {
    alerts.push({
      id: 'rule-lean-bulk-ready',
      type: 'success',
      title: 'Lean-Bulk-Freigabe (Seca-Schwelle erreicht)',
      message: `KFA ${formatDeDecimal(bfPct)}% (<= 11,5%) & SMM ${formatDeDecimal(smm)} kg (>= 35,0 kg): Optimale Insulinsensitivität. Wechsel in den Lean Bulk (+250 bis +300 kcal) empfohlen.`,
      recommendedPhase: 'lean_bulk',
    });
  }

  // Rule 2: Lean Bulk stop condition (Partitioning protection)
  if (!Number.isNaN(bfPct) && bfPct >= 15.0) {
    alerts.push({
      id: 'rule-partitioning-warning',
      type: 'danger',
      title: 'Partitionierungs-Warnung (KFA >= 15%)',
      message: `KFA liegt bei ${formatDeDecimal(bfPct)}%. Insulinsensitivität und Nährstoffpartitionierung verschlechtern sich. 28-Tage Mini-Cut (-500 bis -700 kcal) empfohlen.`,
      recommendedPhase: 'mini_cut',
    });
  }

  // Rule 3: Mini-Cut substance protection & 28-day hard limit
  if (phase === 'mini_cut') {
    if (phaseDay >= 28) {
      alerts.push({
        id: 'rule-minicut-complete',
        type: 'warning',
        title: `Mini-Cut Limit erreicht (Tag ${phaseDay}/28)`,
        message:
          'Hartes 28-Tage-Limit erreicht, um metabolische Anpassungen (T3/T4, Leptin) zu vermeiden. Jetzt auf Erhalt/Rebound wechseln (Superkompensation nutzen).',
        recommendedPhase: 'lean_bulk',
      });
    } else {
      alerts.push({
        id: 'rule-minicut-protection',
        type: 'info',
        title: `Mini-Cut Substanzschutz (Tag ${phaseDay}/28)`,
        message: `Protein-Untergrenze strikt >= ${todayTargets.proteinMin} g halten. Trainingsintensität im Doggcrapp-Split schwer lassen (kein Wechsel auf High-Reps!).`,
      });
    }
  }

  // Rule 4: Evening Protein-Gap Trigger
  const remainingProtein = Number((todayTargets.protein - (todayTotals?.protein || 0)).toFixed(1));
  const remainingKcal = Math.round(todayTargets.kcal - (todayTotals?.kcal || 0));
  if (currentHour >= 18 && remainingProtein > 30) {
    const withOats =
      remainingKcal >= 450
        ? ' + 40–50g Haferflocken (Rest-kcal reichen aus)'
        : ' (ohne Haferflocken wegen Rest-kcal)';
    alerts.push({
      id: 'rule-protein-filler',
      type: 'warning',
      title: `Abend-Protein-Lücke: noch ${formatDeDecimal(remainingProtein)} g offen`,
      message: `Empfohlener Filler: 250g Magerquark + 30g Whey (~54g Protein, ~285 kcal)${withOats}.`,
      quickFiller: {
        name: 'Protein-Filler: Magerquark (250g) + Whey (30g)',
        kcal: 285,
        protein: 54,
        carbs: 11.5,
        fat: 2.2,
        amountLabel: '1 Portion (280g)',
        mealSlot: 'Abendessen',
      },
    });
  }

  // NEAT Step-Coupling Alert (uses actual TDEE adjustment neatDeltaKcal anchored at 10,000 steps)
  const stepsBaseline = Number(biometrics?.stepsBaseline) || 10000;
  if (todaySteps !== null && todaySteps !== undefined && todaySteps > 0 && todaySteps < stepsBaseline) {
    const actualDelta = todayTargets.tdee.neatDeltaKcal || 0;
    const missingSteps = (stepsBaseline - todaySteps).toLocaleString('de-DE');
    const baselineLabel = stepsBaseline.toLocaleString('de-DE');
    const tdeeNote =
      actualDelta < 0
        ? `TDEE wurde automatisch um ${actualDelta} kcal korrigiert (Referenz: 10.000 Schritte).`
        : actualDelta > 0
        ? `TDEE liegt noch bei +${actualDelta} kcal über der 10.000-Schritte-Referenz.`
        : 'TDEE entspricht exakt der 10.000-Schritte-Referenz (0 kcal Korrektur).';

    alerts.push({
      id: 'rule-neat-steps',
      type: 'info',
      title: `NEAT unter Baseline (${todaySteps.toLocaleString('de-DE')} / ${baselineLabel} Schritte)`,
      message: `${tdeeNote} Noch ${missingSteps} Schritte bis zu deiner ${baselineLabel}-Baseline.`,
    });
  }

  return alerts;
};
