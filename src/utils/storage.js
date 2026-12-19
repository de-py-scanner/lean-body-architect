/**
 * Local-First Storage Utility for Lean Body Architect
 * Persists biometrics, phase config, daily food logs, custom foods, meal-prep recipes, and Seca history.
 */

import { DEFAULT_BIOMETRICS } from './tdeeEngine';
import { DEFAULT_PHASE_CONFIG } from './coachingEngine';
import { getLocalDateKey } from './dateUtils';

export const STORAGE_KEY = 'lba_app_data_v1';

export const DEFAULT_FOOD_LIBRARY = [
  { id: 'food_magerquark', name: 'Magerquark (Speisequark 0,2%)', brand: 'Basis', kcalPer100g: 67, proteinPer100g: 12.0, carbsPer100g: 4.1, fatPer100g: 0.2, favorite: true },
  { id: 'food_whey', name: 'Whey Protein Isolat', brand: 'Basis', kcalPer100g: 390, proteinPer100g: 80.0, carbsPer100g: 4.0, fatPer100g: 5.5, favorite: true },
  { id: 'food_chicken', name: 'Hähnchenbrustfilet (roh)', brand: 'Basis', kcalPer100g: 110, proteinPer100g: 23.0, carbsPer100g: 0.0, fatPer100g: 1.5, favorite: true },
  { id: 'food_oats', name: 'Haferflocken (zart)', brand: 'Basis', kcalPer100g: 372, proteinPer100g: 13.5, carbsPer100g: 58.7, fatPer100g: 7.0, favorite: true },
  { id: 'food_rice', name: 'Basmatireis (ungekocht)', brand: 'Basis', kcalPer100g: 350, proteinPer100g: 7.5, carbsPer100g: 77.5, fatPer100g: 0.8, favorite: true },
  { id: 'food_eggs', name: 'Hühnerei (Größe M)', brand: 'Basis', kcalPer100g: 143, proteinPer100g: 12.6, carbsPer100g: 0.7, fatPer100g: 9.5, favorite: true },
  { id: 'food_skyr', name: 'Skyr Natur', brand: 'Basis', kcalPer100g: 63, proteinPer100g: 11.0, carbsPer100g: 4.0, fatPer100g: 0.2, favorite: false },
  { id: 'food_salmon', name: 'Lachsfilet (roh)', brand: 'Basis', kcalPer100g: 208, proteinPer100g: 20.4, carbsPer100g: 0.0, fatPer100g: 13.4, favorite: false },
  { id: 'food_potatoes', name: 'Kartoffeln (roh)', brand: 'Basis', kcalPer100g: 77, proteinPer100g: 2.0, carbsPer100g: 17.0, fatPer100g: 0.1, favorite: false },
  { id: 'food_banana', name: 'Banane', brand: 'Basis', kcalPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 22.8, fatPer100g: 0.3, favorite: false },
  { id: 'food_olive_oil', name: 'Olivenöl (nativ extra)', brand: 'Basis', kcalPer100g: 884, proteinPer100g: 0.0, carbsPer100g: 0.0, fatPer100g: 100.0, favorite: false },
  { id: 'food_broccoli', name: 'Brokkoli', brand: 'Basis', kcalPer100g: 34, proteinPer100g: 2.8, carbsPer100g: 6.6, fatPer100g: 0.4, favorite: false },
];

export const DEFAULT_RECIPES = [
  {
    id: 'recipe_evening_filler',
    name: 'Abend-Protein-Filler (Quark + Whey)',
    servings: 1,
    totalKcal: 285,
    totalProtein: 54.0,
    totalCarbs: 11.5,
    totalFat: 2.2,
    notes: '250g Magerquark + 30g Whey Protein',
  },
  {
    id: 'recipe_chicken_rice_prep',
    name: 'Meal-Prep: Hähnchen-Reis-Pfanne (2 Portionen)',
    servings: 2,
    totalKcal: 1140,
    totalProtein: 106.0,
    totalCarbs: 155.0,
    totalFat: 10.0,
    notes: '400g Hähnchenbrust + 200g Basmatireis (roh) + Gemüse – für 2 Tage gekocht',
  },
];

export const EMPTY_DELETED_IDS = {
  meals: [],
  customFoods: [],
  recipes: [],
  secaLogs: [],
};

const normalizeDeletedIds = (raw) => ({
  meals: Array.isArray(raw?.meals) ? [...new Set(raw.meals.filter(Boolean))] : [],
  customFoods: Array.isArray(raw?.customFoods) ? [...new Set(raw.customFoods.filter(Boolean))] : [],
  recipes: Array.isArray(raw?.recipes) ? [...new Set(raw.recipes.filter(Boolean))] : [],
  secaLogs: Array.isArray(raw?.secaLogs) ? [...new Set(raw.secaLogs.filter(Boolean))] : [],
});

const getInitialData = () => {
  const today = getLocalDateKey();
  return {
    version: '1.0.0',
    biometrics: { ...DEFAULT_BIOMETRICS },
    phaseConfig: { ...DEFAULT_PHASE_CONFIG, startDate: today },
    dailyLogs: {},
    customFoods: [...DEFAULT_FOOD_LIBRARY],
    recipes: [...DEFAULT_RECIPES],
    secaLogs: [],
    deletedIds: {
      meals: [],
      customFoods: [],
      recipes: [],
      secaLogs: [],
    },
  };
};

export const loadData = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getInitialData();
      saveData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const initial = getInitialData();
    return {
      ...initial,
      ...parsed,
      biometrics: { ...initial.biometrics, ...(parsed.biometrics || {}) },
      phaseConfig: { ...initial.phaseConfig, ...(parsed.phaseConfig || {}) },
      dailyLogs: parsed.dailyLogs || {},
      customFoods: Array.isArray(parsed.customFoods) && parsed.customFoods.length > 0
        ? parsed.customFoods
        : initial.customFoods,
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : initial.recipes,
      secaLogs: Array.isArray(parsed.secaLogs)
        ? parsed.secaLogs.filter((s) => s.id !== 'seca_initial')
        : [],
      deletedIds: normalizeDeletedIds(parsed.deletedIds),
    };
  } catch {
    return getInitialData();
  }
};

export const saveData = (data) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
};

export const exportDataAsJson = () => {
  const data = loadData();
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = getLocalDateKey();
  link.href = url;
  link.download = `lean_body_architect_backup_${dateStr}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const formatDeDecimal = (value) => (Number(value) || 0).toFixed(1).replace('.', ',');

export const exportLogsAsCsv = () => {
  const data = loadData();
  const headers = ['Date', 'DayType', 'Steps', 'MealSlot', 'Food', 'Amount', 'kcal', 'Protein_g', 'Carbs_g', 'Fat_g'];
  const rows = [headers.join(';')];

  Object.keys(data.dailyLogs || {})
    .sort()
    .forEach((dateKey) => {
      const log = data.dailyLogs[dateKey];
      const dayType = log.isTrainingDay ? 'Trainingstag' : 'Restday';
      (log.meals || []).forEach((m) => {
        const safeName = `"${String(m.name || '').replace(/"/g, '""')}"`;
        const safeAmt = `"${String(m.amountLabel || m.grams || '').replace(/"/g, '""')}"`;
        rows.push([
          dateKey,
          dayType,
          log.steps || 0,
          m.mealSlot || 'Mahlzeit',
          safeName,
          safeAmt,
          Math.round(m.kcal || 0),
          formatDeDecimal(m.protein),
          formatDeDecimal(m.carbs),
          formatDeDecimal(m.fat),
        ].join(';'));
      });
    });

  const blob = new Blob([`\uFEFF${rows.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = getLocalDateKey();
  link.href = url;
  link.download = `lean_body_architect_logs_${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const importDataFromJson = (jsonString) => {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object' || !parsed.biometrics) {
    throw new Error('Ungültiges Backup-Format für Lean Body Architect.');
  }
  const initial = getInitialData();
  const merged = {
    ...initial,
    ...parsed,
    biometrics: { ...initial.biometrics, ...(parsed.biometrics || {}) },
    phaseConfig: { ...initial.phaseConfig, ...(parsed.phaseConfig || {}) },
    dailyLogs: parsed.dailyLogs || {},
    customFoods: Array.isArray(parsed.customFoods) && parsed.customFoods.length > 0
      ? parsed.customFoods
      : initial.customFoods,
    recipes: Array.isArray(parsed.recipes) ? parsed.recipes : initial.recipes,
    secaLogs: Array.isArray(parsed.secaLogs)
      ? parsed.secaLogs.filter((s) => s.id !== 'seca_initial')
      : [],
    deletedIds: normalizeDeletedIds(parsed.deletedIds),
  };
  saveData(merged);
  return merged;
};
