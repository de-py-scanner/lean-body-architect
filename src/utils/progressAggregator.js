/**
 * Progress Aggregator for Day, Week, and Year tabular comparisons
 * Compares logged foods/macros against dynamic Training-Day / Rest-Day targets.
 */

import { calculateDailyTargets } from './coachingEngine';

export const formatDateKey = (date) => {
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00`) : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const sumMeals = (meals = []) =>
  meals.reduce(
    (acc, m) => ({
      kcal: Math.round(acc.kcal + (Number(m.kcal) || 0)),
      protein: Number((acc.protein + (Number(m.protein) || 0)).toFixed(1)),
      carbs: Number((acc.carbs + (Number(m.carbs) || 0)).toFixed(1)),
      fat: Number((acc.fat + (Number(m.fat) || 0)).toFixed(1)),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

/**
 * Get Monday-to-Sunday date keys for the ISO week containing referenceDateKey
 */
export const getWeekDateKeys = (referenceDateKey) => {
  const ref = new Date(`${referenceDateKey}T00:00:00`);
  const dayOfWeek = ref.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(ref);
  monday.setDate(ref.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return formatDateKey(d);
  });
};

export const aggregateDay = (dateKey, dailyLogs, biometrics, phaseConfig) => {
  const log = dailyLogs[dateKey] || {
    date: dateKey,
    isTrainingDay: false,
    steps: biometrics?.stepsBaseline || 10000,
    meals: [],
    weight: null,
  };
  const totals = sumMeals(log.meals || []);
  const targets = calculateDailyTargets({
    biometrics,
    phaseConfig,
    isTrainingDay: Boolean(log.isTrainingDay),
    steps: log.steps ?? biometrics?.stepsBaseline ?? 10000,
  });

  const deltaKcal = totals.kcal - targets.kcal;
  const remainingKcal = targets.kcal - totals.kcal;
  const hasEntries = (log.meals || []).length > 0;

  return {
    date: dateKey,
    isTrainingDay: Boolean(log.isTrainingDay),
    steps: log.steps ?? 0,
    weight: log.weight ?? null,
    meals: log.meals || [],
    hasEntries,
    totals,
    targets,
    deltaKcal,
    remainingKcal,
    proteinMet: totals.protein >= targets.proteinMin,
  };
};

export const aggregateWeek = (referenceDateKey, dailyLogs, biometrics, phaseConfig) => {
  const keys = getWeekDateKeys(referenceDateKey);
  const days = keys.map((k) => aggregateDay(k, dailyLogs, biometrics, phaseConfig));

  const loggedDays = days.filter((d) => d.hasEntries);
  const totalKcal = days.reduce((s, d) => s + d.totals.kcal, 0);
  const targetKcalLogged = loggedDays.reduce((s, d) => s + d.targets.kcal, 0);
  const targetKcalFullWeek = days.reduce((s, d) => s + d.targets.kcal, 0);
  const totalProtein = Number(days.reduce((s, d) => s + d.totals.protein, 0).toFixed(1));
  const totalCarbs = Number(days.reduce((s, d) => s + d.totals.carbs, 0).toFixed(1));
  const totalFat = Number(days.reduce((s, d) => s + d.totals.fat, 0).toFixed(1));

  const count = loggedDays.length || 1;
  const avgKcal = Math.round(totalKcal / count);
  const avgTargetKcal = Math.round(targetKcalLogged / count);
  const avgProtein = Number((totalProtein / count).toFixed(1));
  const weeklyDeltaLogged = totalKcal - targetKcalLogged;

  // Weekly compensation rule: no penalty if weekly average stays within ±150 kcal/day and protein target is met
  const avgDeltaPerLoggedDay = Math.round(weeklyDeltaLogged / count);
  const compensationOk =
    loggedDays.length > 0 &&
    Math.abs(avgDeltaPerLoggedDay) <= 150 &&
    avgProtein >= (days[0]?.targets?.proteinMin || 165);

  return {
    startDate: keys[0],
    endDate: keys[6],
    days,
    loggedDaysCount: loggedDays.length,
    totalKcal,
    targetKcalLogged,
    targetKcalFullWeek,
    weeklyDeltaLogged,
    avgKcal,
    avgTargetKcal,
    avgDeltaPerLoggedDay,
    avgProtein,
    totalProtein,
    totalCarbs,
    totalFat,
    compensationOk,
  };
};

const MONTH_NAMES_DE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

export const aggregateYear = (year, dailyLogs, biometrics, phaseConfig) => {
  const targetYear = Number(year) || new Date().getFullYear();
  const months = MONTH_NAMES_DE.map((label, monthIdx) => {
    const monthPrefix = `${targetYear}-${String(monthIdx + 1).padStart(2, '0')}-`;
    const matchingKeys = Object.keys(dailyLogs || {})
      .filter((k) => k.startsWith(monthPrefix))
      .sort();

    const daySummaries = matchingKeys
      .map((k) => aggregateDay(k, dailyLogs, biometrics, phaseConfig))
      .filter((d) => d.hasEntries);

    const loggedDays = daySummaries.length;
    const totalKcal = daySummaries.reduce((s, d) => s + d.totals.kcal, 0);
    const totalTargetKcal = daySummaries.reduce((s, d) => s + d.targets.kcal, 0);
    const totalProtein = Number(daySummaries.reduce((s, d) => s + d.totals.protein, 0).toFixed(1));
    const totalCarbs = Number(daySummaries.reduce((s, d) => s + d.totals.carbs, 0).toFixed(1));
    const totalFat = Number(daySummaries.reduce((s, d) => s + d.totals.fat, 0).toFixed(1));
    const trainingDays = daySummaries.filter((d) => d.isTrainingDay).length;

    return {
      monthIndex: monthIdx,
      monthLabel: label,
      shortLabel: label.slice(0, 3),
      loggedDays,
      trainingDays,
      totalKcal,
      totalTargetKcal,
      deltaKcal: totalKcal - totalTargetKcal,
      avgKcal: loggedDays ? Math.round(totalKcal / loggedDays) : 0,
      avgTargetKcal: loggedDays ? Math.round(totalTargetKcal / loggedDays) : 0,
      avgProtein: loggedDays ? Number((totalProtein / loggedDays).toFixed(1)) : 0,
      avgCarbs: loggedDays ? Number((totalCarbs / loggedDays).toFixed(1)) : 0,
      avgFat: loggedDays ? Number((totalFat / loggedDays).toFixed(1)) : 0,
    };
  });

  const totalLoggedDays = months.reduce((s, m) => s + m.loggedDays, 0);
  const totalKcal = months.reduce((s, m) => s + m.totalKcal, 0);
  const totalTargetKcal = months.reduce((s, m) => s + m.totalTargetKcal, 0);

  return {
    year: targetYear,
    months,
    totalLoggedDays,
    totalKcal,
    totalTargetKcal,
    totalDeltaKcal: totalKcal - totalTargetKcal,
    avgKcalPerLoggedDay: totalLoggedDays ? Math.round(totalKcal / totalLoggedDays) : 0,
    avgTargetPerLoggedDay: totalLoggedDays ? Math.round(totalTargetKcal / totalLoggedDays) : 0,
  };
};
