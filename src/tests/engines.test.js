import { describe, it, expect } from 'vitest';
import { calculateFFM, calculateBMR, calculateTDEE, DEFAULT_BIOMETRICS } from '../utils/tdeeEngine';
import {
  calculateDailyTargets,
  validateCalorieDelta,
  calculateRecipePortion,
  scaleMealPortion,
  evaluateCoachingRules,
} from '../utils/coachingEngine';
import { aggregateDay, aggregateWeek, aggregateYear } from '../utils/progressAggregator';

describe('TDEE & Metabolism Engine', () => {
  it('calculates exact FFM and averaged athletic BMR for reference user (81.5kg, 11.3% KFA)', () => {
    expect(calculateFFM(81.5, 11.3)).toBe(72.29);
    const bmr = calculateBMR(DEFAULT_BIOMETRICS);
    expect(bmr.katchMcArdle).toBe(1931);
    expect(bmr.cunningham).toBe(2090);
    expect(bmr.bmrAvg).toBe(2011);
  });

  it('applies calibrated Real-World TDEE and NEAT penalty below 10,000 steps', () => {
    const tdeeBaseline = calculateTDEE(DEFAULT_BIOMETRICS, 10000);
    expect(tdeeBaseline.tdeeRest).toBe(2350);
    expect(tdeeBaseline.tdeeTrain).toBe(2650);
    expect(tdeeBaseline.neatBelowBaseline).toBe(false);
    expect(tdeeBaseline.highInsulinSensitivity).toBe(true);

    const tdeeLowSteps = calculateTDEE(DEFAULT_BIOMETRICS, 5000);
    expect(tdeeLowSteps.neatBelowBaseline).toBe(true);
    expect(tdeeLowSteps.neatPenaltyKcal).toBe(200);
    expect(tdeeLowSteps.tdeeRest).toBe(2150);

    const tdeeHighBaseline = calculateTDEE({ ...DEFAULT_BIOMETRICS, stepsBaseline: 12500 });
    expect(tdeeHighBaseline.neatDeltaKcal).toBe(100);
    expect(tdeeHighBaseline.tdeeRest).toBe(2450);
    expect(tdeeHighBaseline.tdeeTrain).toBe(2750);
  });
});

describe('Coaching & Macro-Priority Engine', () => {
  it('blocks aggressive bulk >= +500 kcal/day', () => {
    expect(validateCalorieDelta(500).allowed).toBe(false);
    expect(validateCalorieDelta(300).allowed).toBe(true);
  });

  it('calculates asymmetric Training-Day vs Rest-Day targets with Protein Priority 1', () => {
    const restCut = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', proteinFactor: 2.15, fatGramsRest: 75, fatGramsTrain: 65 },
      isTrainingDay: false,
    });
    const trainCut = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', proteinFactor: 2.15, fatGramsRest: 75, fatGramsTrain: 65 },
      isTrainingDay: true,
    });

    expect(restCut.kcal).toBe(2000);
    expect(trainCut.kcal).toBe(2500);
    expect(restCut.protein).toBe(175);
    expect(trainCut.protein).toBe(175);
    expect(trainCut.carbs).toBeGreaterThan(restCut.carbs);

    // Standard mode keeps fat identical on rest and training days
    const stdRest = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', macroMode: 'standard', proteinFactor: 2.15, fatGramsStandard: 70 },
      isTrainingDay: false,
    });
    const stdTrain = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', macroMode: 'standard', proteinFactor: 2.15, fatGramsStandard: 70 },
      isTrainingDay: true,
    });
    expect(stdRest.fat).toBe(70);
    expect(stdTrain.fat).toBe(70);

    // Carb Cycling shifts fat lower on training days and higher on rest days
    const ccRest = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', macroMode: 'carb_cycling', proteinFactor: 2.15, fatGramsRest: 85, fatGramsTrain: 55 },
      isTrainingDay: false,
    });
    const ccTrain = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', macroMode: 'carb_cycling', proteinFactor: 2.15, fatGramsRest: 85, fatGramsTrain: 55 },
      isTrainingDay: true,
    });
    expect(ccRest.fat).toBe(85);
    expect(ccTrain.fat).toBe(55);
    expect(ccTrain.carbs - ccRest.carbs).toBeGreaterThan(stdTrain.carbs - stdRest.carbs);
  });

  it('divides Meal-Prep recipes accurately by servings (Rule 5)', () => {
    const portion = calculateRecipePortion(
      { servings: 2, totalKcal: 1140, totalProtein: 106, totalCarbs: 155, totalFat: 10 },
      1
    );
    expect(portion.kcal).toBe(570);
    expect(portion.protein).toBe(53);
    expect(portion.carbs).toBe(77.5);
    expect(portion.fat).toBe(5);
  });

  it('scales logged meal portions proportionally by grams or factor', () => {
    const base = { name: 'Magerquark', grams: 200, amountLabel: '200g', kcal: 134, protein: 24, carbs: 8.2, fat: 0.4 };
    const byGrams = scaleMealPortion(base, { newGrams: 300 });
    expect(byGrams.grams).toBe(300);
    expect(byGrams.kcal).toBe(201);
    expect(byGrams.protein).toBe(36);

    const byFactor = scaleMealPortion(base, { factor: 0.5 });
    expect(byFactor.grams).toBe(100);
    expect(byFactor.kcal).toBe(67);
    expect(byFactor.protein).toBe(12);
  });

  it('skips gram scaling without base grams and avoids nested factor labels', () => {
    const noGrams = { name: 'Bowl', grams: null, amountLabel: '1 Portion', kcal: 400, protein: 30, carbs: 40, fat: 10 };
    const skipped = scaleMealPortion(noGrams, { newGrams: 150 });
    expect(skipped.scalingSkipped).toBe(true);
    expect(skipped.amountLabel).toBe('1 Portion');
    expect(skipped.grams).toBeNull();
    expect(skipped.kcal).toBe(400);
    expect(skipped.protein).toBe(30);

    const half = scaleMealPortion(noGrams, { factor: 0.5 });
    expect(half.amountLabel).toBe('0.5× (1 Portion)');
    expect(half.kcal).toBe(200);

    const quarter = scaleMealPortion(half, { factor: 0.5 });
    expect(quarter.amountLabel).toBe('0.25× (1 Portion)');
    expect(quarter.amountLabel).not.toContain('0.5× (0.5×');
    expect(quarter.kcal).toBe(100);

    const backToHalf = scaleMealPortion(quarter, { factor: 2 });
    expect(backToHalf.amountLabel).toBe('0.5× (1 Portion)');
    const backToFull = scaleMealPortion(backToHalf, { factor: 2 });
    expect(backToFull.amountLabel).toBe('1 Portion');

    const preWrappedComma = { name: 'Suppe', grams: null, amountLabel: '0,5× (1 Schüssel)', kcal: 200, protein: 10, carbs: 20, fat: 5 };
    const quarterComma = scaleMealPortion(preWrappedComma, { factor: 0.5 });
    expect(quarterComma.amountLabel).toBe('0.25× (1 Schüssel)');
    expect(quarterComma.kcal).toBe(100);
  });

  it('honors customDeltaKcal symmetrically across all phases and clamps below +500 kcal', () => {
    const bulkMaintRest = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'lean_bulk', customDeltaKcal: 0 },
      isTrainingDay: false,
    });
    const bulkMaintTrain = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'lean_bulk', customDeltaKcal: 0 },
      isTrainingDay: true,
    });
    expect(bulkMaintRest.kcal).toBe(2350);
    expect(bulkMaintTrain.kcal).toBe(2650);
    expect(bulkMaintRest.plannedDelta).toBe(0);
    expect(bulkMaintTrain.plannedDelta).toBe(0);

    const customCutRest = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', customDeltaKcal: -300 },
      isTrainingDay: false,
    });
    const customCutTrain = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', customDeltaKcal: -300 },
      isTrainingDay: true,
    });
    expect(customCutRest.kcal).toBe(2050);
    expect(customCutTrain.kcal).toBe(2350);
    expect(customCutRest.plannedDelta).toBe(-300);

    const customMiniCut = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'mini_cut', customDeltaKcal: -600 },
      isTrainingDay: false,
    });
    expect(customMiniCut.kcal).toBe(1750);
    expect(customMiniCut.plannedDelta).toBe(-600);

    const clampedBulk = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'lean_bulk', customDeltaKcal: 650 },
      isTrainingDay: false,
    });
    expect(clampedBulk.plannedDelta).toBe(499);
    const clampedCut = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', customDeltaKcal: 700 },
      isTrainingDay: true,
    });
    expect(clampedCut.plannedDelta).toBe(499);
  });

  it('enforces 2.0 g/kg protein floor in mini_cut and allows down to 1.6 g/kg elsewhere', () => {
    const expectedMin = Math.round(DEFAULT_BIOMETRICS.weight * 2.0);
    const miniCutLowP = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'mini_cut', proteinFactor: 1.5 },
      isTrainingDay: false,
    });
    expect(miniCutLowP.proteinMin).toBe(expectedMin);
    expect(miniCutLowP.protein).toBe(expectedMin);

    const cutCustomP = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', proteinFactor: 1.8 },
      isTrainingDay: false,
    });
    expect(cutCustomP.proteinMin).toBe(expectedMin);
    expect(cutCustomP.protein).toBe(Math.round(DEFAULT_BIOMETRICS.weight * 1.8));

    const cutVeryLowP = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', proteinFactor: 1.2 },
      isTrainingDay: false,
    });
    expect(cutVeryLowP.protein).toBe(Math.round(DEFAULT_BIOMETRICS.weight * 1.6));
  });

  it('triggers Coaching Rules for Seca thresholds, Mini-Cut limit, and Evening Protein Gap', () => {
    const targets = calculateDailyTargets({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut' },
      isTrainingDay: false,
    });

    // Rule 1 + Rule 4
    const alerts = evaluateCoachingRules({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', startDate: '2026-12-01' },
      todayTotals: { kcal: 1500, protein: 120, carbs: 130, fat: 55 },
      todayTargets: targets,
      todaySteps: 10500,
      currentHour: 20,
      dateKey: '2026-12-17',
    });

    expect(alerts.some((a) => a.id === 'rule-lean-bulk-ready')).toBe(true);
    expect(alerts.some((a) => a.id === 'rule-protein-filler')).toBe(true);

    // German decimal formatting in alert messages and titles
    const leanBulkAlert = alerts.find((a) => a.id === 'rule-lean-bulk-ready');
    expect(leanBulkAlert.message).toContain('11,3%');
    expect(leanBulkAlert.message).toContain('35,49 kg');

    const decimalGapAlerts = evaluateCoachingRules({
      biometrics: DEFAULT_BIOMETRICS,
      phaseConfig: { phase: 'cut', startDate: '2026-12-01' },
      todayTotals: { kcal: 1500, protein: 120.5, carbs: 130, fat: 55 },
      todayTargets: targets,
      todaySteps: 10500,
      currentHour: 20,
      dateKey: '2026-12-17',
    });
    const fillerAlert = decimalGapAlerts.find((a) => a.id === 'rule-protein-filler');
    expect(fillerAlert.title).toContain('54,5 g');

    // Rule 2: Partitioning warning at >= 15% BF
    const highBfAlerts = evaluateCoachingRules({
      biometrics: { ...DEFAULT_BIOMETRICS, bfPct: 15.2 },
      phaseConfig: { phase: 'lean_bulk', startDate: '2026-12-01' },
      todayTotals: { kcal: 2300, protein: 175, carbs: 200, fat: 75 },
      todayTargets: targets,
      todaySteps: 10000,
      currentHour: 14,
      dateKey: '2026-12-17',
    });
    const partitioningAlert = highBfAlerts.find((a) => a.id === 'rule-partitioning-warning');
    expect(partitioningAlert).toBeDefined();
    expect(partitioningAlert.message).toContain('15,2%');

    // Rule 3: Mini-Cut 28-day hard limit
    const miniCutAlerts = evaluateCoachingRules({
      biometrics: { ...DEFAULT_BIOMETRICS, bfPct: 13.0 },
      phaseConfig: { phase: 'mini_cut', startDate: '2026-11-19' },
      todayTotals: { kcal: 1850, protein: 175, carbs: 140, fat: 65 },
      todayTargets: targets,
      todaySteps: 10000,
      currentHour: 14,
      dateKey: '2026-12-17',
    });
    expect(miniCutAlerts.some((a) => a.id === 'rule-minicut-complete')).toBe(true);
  });

  it('reports actual NEAT TDEE delta (0 kcal) when steps equal 10k but baseline is 12k', () => {
    const customBio = { ...DEFAULT_BIOMETRICS, stepsBaseline: 12000 };
    const targets = calculateDailyTargets({
      biometrics: customBio,
      phaseConfig: { phase: 'cut' },
      isTrainingDay: false,
      steps: 10000,
    });
    const alerts = evaluateCoachingRules({
      biometrics: customBio,
      phaseConfig: { phase: 'cut', startDate: '2026-12-01' },
      todayTotals: { kcal: 1500, protein: 175, carbs: 100, fat: 60 },
      todayTargets: targets,
      todaySteps: 10000,
      currentHour: 14,
      dateKey: '2026-12-17',
    });
    const neatAlert = alerts.find((a) => a.id === 'rule-neat-steps');
    expect(neatAlert).toBeDefined();
    expect(neatAlert.title).toContain('12.000');
    expect(neatAlert.message).toContain('0 kcal Korrektur');
    expect(neatAlert.message).not.toContain('-80 kcal');
  });
});

describe('Day / Week / Year Progress Aggregator', () => {
  const sampleLogs = {
    '2026-12-14': {
      date: '2026-12-14',
      isTrainingDay: false,
      steps: 10500,
      meals: [{ id: '1', name: 'Mahlzeit A', kcal: 1969, protein: 166, carbs: 144, fat: 70 }],
    },
    '2026-12-15': {
      date: '2026-12-15',
      isTrainingDay: true,
      steps: 11200,
      meals: [{ id: '2', name: 'Mahlzeit B', kcal: 2510, protein: 186, carbs: 260, fat: 72 }],
    },
  };

  it('aggregates day, week, and year accurately', () => {
    const phaseConfig = { phase: 'cut', proteinFactor: 2.15, fatGramsRest: 75, fatGramsTrain: 65 };
    const day = aggregateDay('2026-12-14', sampleLogs, DEFAULT_BIOMETRICS, phaseConfig);
    expect(day.totals.kcal).toBe(1969);
    // 10,500 steps adds +20 kcal NEAT -> target 2020 kcal -> 1969 - 2020 = -51
    expect(day.deltaKcal).toBe(-51);

    const week = aggregateWeek('2026-12-15', sampleLogs, DEFAULT_BIOMETRICS, phaseConfig);
    expect(week.loggedDaysCount).toBe(2);
    expect(week.totalKcal).toBe(4479);
    expect(week.compensationOk).toBe(true);

    const year = aggregateYear(2026, sampleLogs, DEFAULT_BIOMETRICS, phaseConfig);
    expect(year.totalLoggedDays).toBe(2);
    expect(year.months[11].loggedDays).toBe(2);
    expect(year.months[11].trainingDays).toBe(1);
  });
});
