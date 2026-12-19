import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { loadData, saveData } from '../utils/storage';
import { initSyncFromUrlParams } from '../utils/cloudSync';
import { formatDateKey } from '../utils/progressAggregator';

const AppContext = createContext();

const normalizeDeletedIds = (deletedIds) => ({
  meals: Array.isArray(deletedIds?.meals) ? deletedIds.meals : [],
  customFoods: Array.isArray(deletedIds?.customFoods) ? deletedIds.customFoods : [],
  recipes: Array.isArray(deletedIds?.recipes) ? deletedIds.recipes : [],
  secaLogs: Array.isArray(deletedIds?.secaLogs) ? deletedIds.secaLogs : [],
});

const addDeletedId = (prevDeleted, bucket, id) => {
  const base = normalizeDeletedIds(prevDeleted);
  if (!id || base[bucket].includes(id)) return base;
  return {
    ...base,
    [bucket]: [...base[bucket], id],
  };
};

const removeDeletedId = (prevDeleted, bucket, id) => {
  const base = normalizeDeletedIds(prevDeleted);
  if (!id || !base[bucket].includes(id)) return base;
  return {
    ...base,
    [bucket]: base[bucket].filter((itemId) => itemId !== id),
  };
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
};

export const AppProvider = ({ children }) => {
  const [data, setData] = useState(() => loadData());
  const [view, setView] = useState('dashboard');
  const [loggerInitialTab, setLoggerInitialTab] = useState('voice');
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(new Date()));

  const openLogger = useCallback((tab = 'voice') => {
    setLoggerInitialTab(tab);
    setView('logger');
  }, []);

  useEffect(() => {
    initSyncFromUrlParams();
  }, []);

  const persist = useCallback((updater) => {
    setData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveData(next);
      return next;
    });
  }, []);

  const refreshData = useCallback(() => {
    setData(loadData());
  }, []);

  const ensureDayLog = (dailyLogs, dateKey, biometrics) => {
    if (dailyLogs[dateKey]) return dailyLogs[dateKey];
    return {
      date: dateKey,
      isTrainingDay: false,
      steps: biometrics?.stepsBaseline || 10000,
      weight: null,
      meals: [],
    };
  };

  const addMealEntry = useCallback(
    (dateKey, meal) => {
      persist((prev) => {
        const now = new Date().toISOString();
        const day = ensureDayLog(prev.dailyLogs, dateKey, prev.biometrics);
        const entry = {
          id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now,
          updatedAt: now,
          mealSlot: meal.mealSlot || 'Mahlzeit',
          name: meal.name,
          amountLabel: meal.amountLabel || (meal.grams ? `${meal.grams}g` : '1 Portion'),
          grams: meal.grams || null,
          kcal: Math.round(Number(meal.kcal) || 0),
          protein: Number((Number(meal.protein) || 0).toFixed(1)),
          carbs: Number((Number(meal.carbs) || 0).toFixed(1)),
          fat: Number((Number(meal.fat) || 0).toFixed(1)),
        };
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...day,
              meals: [...(day.meals || []), entry],
            },
          },
        };
      });
    },
    [persist]
  );

  const deleteMealEntry = useCallback(
    (dateKey, mealId) => {
      persist((prev) => {
        const day = prev.dailyLogs[dateKey];
        if (!day) return prev;
        return {
          ...prev,
          deletedIds: addDeletedId(prev.deletedIds, 'meals', mealId),
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...day,
              meals: (day.meals || []).filter((m) => m.id !== mealId),
            },
          },
        };
      });
    },
    [persist]
  );

  const restoreMealEntry = useCallback(
    (dateKey, meal) => {
      if (!meal?.id) return;
      persist((prev) => {
        const now = new Date().toISOString();
        const day = ensureDayLog(prev.dailyLogs, dateKey, prev.biometrics);
        const existingMeals = day.meals || [];
        const nextMeals = existingMeals.some((m) => m.id === meal.id)
          ? existingMeals
          : [...existingMeals, { ...meal, updatedAt: now }];
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'meals', meal.id),
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...day,
              meals: nextMeals,
            },
          },
        };
      });
    },
    [persist]
  );

  const updateMealEntry = useCallback(
    (dateKey, mealId, updates) => {
      persist((prev) => {
        const day = prev.dailyLogs[dateKey];
        if (!day) return prev;
        const now = new Date().toISOString();
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...day,
              meals: (day.meals || []).map((m) =>
                m.id === mealId
                  ? {
                      ...m,
                      ...updates,
                      updatedAt: now,
                      kcal: Math.round(Number(updates.kcal ?? m.kcal) || 0),
                      protein: Number((Number(updates.protein ?? m.protein) || 0).toFixed(1)),
                      carbs: Number((Number(updates.carbs ?? m.carbs) || 0).toFixed(1)),
                      fat: Number((Number(updates.fat ?? m.fat) || 0).toFixed(1)),
                    }
                  : m
              ),
            },
          },
        };
      });
    },
    [persist]
  );

  const updateDayMeta = useCallback(
    (dateKey, updates) => {
      persist((prev) => {
        const day = ensureDayLog(prev.dailyLogs, dateKey, prev.biometrics);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...day,
              ...updates,
              metaUpdatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [persist]
  );

  const updateBiometrics = useCallback(
    (updates) => {
      persist((prev) => ({
        ...prev,
        biometrics: {
          ...prev.biometrics,
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [persist]
  );

  const updatePhaseConfig = useCallback(
    (updates) => {
      persist((prev) => ({
        ...prev,
        phaseConfig: {
          ...prev.phaseConfig,
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [persist]
  );

  const addSecaMeasurement = useCallback(
    (entry) => {
      persist((prev) => {
        const now = new Date().toISOString();
        const newLog = {
          id: `seca_${Date.now()}`,
          date: entry.date || formatDateKey(new Date()),
          weight: Number(entry.weight),
          bfPct: Number(entry.bfPct),
          smm: Number(entry.smm),
          notes: entry.notes || '',
          updatedAt: now,
        };
        const nextLogs = [newLog, ...(prev.secaLogs || [])].sort((a, b) =>
          b.date.localeCompare(a.date)
        );
        return {
          ...prev,
          biometrics: {
            ...prev.biometrics,
            weight: newLog.weight,
            bfPct: newLog.bfPct,
            smm: newLog.smm,
            updatedAt: now,
          },
          secaLogs: nextLogs,
        };
      });
    },
    [persist]
  );

  const deleteSecaMeasurement = useCallback(
    (secaId) => {
      persist((prev) => ({
        ...prev,
        deletedIds: addDeletedId(prev.deletedIds, 'secaLogs', secaId),
        secaLogs: (prev.secaLogs || []).filter((s) => s.id !== secaId),
      }));
    },
    [persist]
  );

  const restoreSecaMeasurement = useCallback(
    (entry) => {
      if (!entry?.id) return;
      persist((prev) => {
        const now = new Date().toISOString();
        const existing = prev.secaLogs || [];
        const nextLogs = (
          existing.some((s) => s.id === entry.id)
            ? existing
            : [{ ...entry, updatedAt: now }, ...existing]
        ).sort((a, b) => b.date.localeCompare(a.date));
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'secaLogs', entry.id),
          secaLogs: nextLogs,
        };
      });
    },
    [persist]
  );

  const saveCustomFood = useCallback(
    (food) => {
      persist((prev) => {
        const now = new Date().toISOString();
        const existingIdx = (prev.customFoods || []).findIndex(
          (f) => f.id === food.id || f.name.toLowerCase() === food.name.toLowerCase()
        );
        const existingId = existingIdx >= 0 ? prev.customFoods[existingIdx].id : null;
        const normalized = {
          id: food.id || existingId || `food_${Date.now()}`,
          name: food.name.trim(),
          brand: food.brand || 'Eigene DB',
          kcalPer100g: Math.round(Number(food.kcalPer100g) || 0),
          proteinPer100g: Number((Number(food.proteinPer100g) || 0).toFixed(1)),
          carbsPer100g: Number((Number(food.carbsPer100g) || 0).toFixed(1)),
          fatPer100g: Number((Number(food.fatPer100g) || 0).toFixed(1)),
          favorite: Boolean(food.favorite),
          updatedAt: now,
        };
        const nextFoods = [...(prev.customFoods || [])];
        if (existingIdx >= 0) {
          nextFoods[existingIdx] = normalized;
        } else {
          nextFoods.unshift(normalized);
        }
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'customFoods', normalized.id),
          customFoods: nextFoods,
        };
      });
    },
    [persist]
  );

  const deleteCustomFood = useCallback(
    (foodId) => {
      persist((prev) => ({
        ...prev,
        deletedIds: addDeletedId(prev.deletedIds, 'customFoods', foodId),
        customFoods: (prev.customFoods || []).filter((f) => f.id !== foodId),
      }));
    },
    [persist]
  );

  const restoreCustomFood = useCallback(
    (food) => {
      if (!food?.id) return;
      persist((prev) => {
        const now = new Date().toISOString();
        const existing = prev.customFoods || [];
        const nextFoods = existing.some((f) => f.id === food.id)
          ? existing
          : [{ ...food, updatedAt: now }, ...existing];
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'customFoods', food.id),
          customFoods: nextFoods,
        };
      });
    },
    [persist]
  );

  const toggleFoodFavorite = useCallback(
    (foodId) => {
      const now = new Date().toISOString();
      persist((prev) => ({
        ...prev,
        customFoods: (prev.customFoods || []).map((f) =>
          f.id === foodId ? { ...f, favorite: !f.favorite, updatedAt: now } : f
        ),
      }));
    },
    [persist]
  );

  const saveRecipe = useCallback(
    (recipe) => {
      persist((prev) => {
        const now = new Date().toISOString();
        const normalized = {
          id: recipe.id || `recipe_${Date.now()}`,
          name: recipe.name.trim(),
          servings: Math.max(1, Number(recipe.servings) || 1),
          totalKcal: Math.round(Number(recipe.totalKcal) || 0),
          totalProtein: Number((Number(recipe.totalProtein) || 0).toFixed(1)),
          totalCarbs: Number((Number(recipe.totalCarbs) || 0).toFixed(1)),
          totalFat: Number((Number(recipe.totalFat) || 0).toFixed(1)),
          notes: recipe.notes || '',
          updatedAt: now,
        };
        const nextRecipes = [
          normalized,
          ...(prev.recipes || []).filter((r) => r.id !== normalized.id),
        ];
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'recipes', normalized.id),
          recipes: nextRecipes,
        };
      });
    },
    [persist]
  );

  const deleteRecipe = useCallback(
    (recipeId) => {
      persist((prev) => ({
        ...prev,
        deletedIds: addDeletedId(prev.deletedIds, 'recipes', recipeId),
        recipes: (prev.recipes || []).filter((r) => r.id !== recipeId),
      }));
    },
    [persist]
  );

  const restoreRecipe = useCallback(
    (recipe) => {
      if (!recipe?.id) return;
      persist((prev) => {
        const now = new Date().toISOString();
        const existing = prev.recipes || [];
        const nextRecipes = existing.some((r) => r.id === recipe.id)
          ? existing
          : [{ ...recipe, updatedAt: now }, ...existing];
        return {
          ...prev,
          deletedIds: removeDeletedId(prev.deletedIds, 'recipes', recipe.id),
          recipes: nextRecipes,
        };
      });
    },
    [persist]
  );

  const contextValue = useMemo(
    () => ({
      data,
      biometrics: data.biometrics,
      phaseConfig: data.phaseConfig,
      dailyLogs: data.dailyLogs,
      customFoods: data.customFoods,
      recipes: data.recipes,
      secaLogs: data.secaLogs,
      view,
      setView,
      loggerInitialTab,
      openLogger,
      selectedDate,
      setSelectedDate,
      addMealEntry,
      updateMealEntry,
      deleteMealEntry,
      restoreMealEntry,
      updateDayMeta,
      updateBiometrics,
      updatePhaseConfig,
      addSecaMeasurement,
      deleteSecaMeasurement,
      restoreSecaMeasurement,
      saveCustomFood,
      deleteCustomFood,
      restoreCustomFood,
      toggleFoodFavorite,
      saveRecipe,
      deleteRecipe,
      restoreRecipe,
      refreshData,
    }),
    [
      data,
      view,
      loggerInitialTab,
      openLogger,
      selectedDate,
      addMealEntry,
      updateMealEntry,
      deleteMealEntry,
      restoreMealEntry,
      updateDayMeta,
      updateBiometrics,
      updatePhaseConfig,
      addSecaMeasurement,
      deleteSecaMeasurement,
      restoreSecaMeasurement,
      saveCustomFood,
      deleteCustomFood,
      restoreCustomFood,
      toggleFoodFavorite,
      saveRecipe,
      deleteRecipe,
      restoreRecipe,
      refreshData,
    ]
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
};
