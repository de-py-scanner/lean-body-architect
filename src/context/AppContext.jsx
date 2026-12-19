import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loadData, saveData } from '../utils/storage';
import { initSyncFromUrlParams } from '../utils/cloudSync';
import { formatDateKey } from '../utils/progressAggregator';

const AppContext = createContext();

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
        const day = ensureDayLog(prev.dailyLogs, dateKey, prev.biometrics);
        const entry = {
          id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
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

  const updateMealEntry = useCallback(
    (dateKey, mealId, updates) => {
      persist((prev) => {
        const day = prev.dailyLogs[dateKey];
        if (!day) return prev;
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
            [dateKey]: { ...day, ...updates },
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
        biometrics: { ...prev.biometrics, ...updates },
      }));
    },
    [persist]
  );

  const updatePhaseConfig = useCallback(
    (updates) => {
      persist((prev) => ({
        ...prev,
        phaseConfig: { ...prev.phaseConfig, ...updates },
      }));
    },
    [persist]
  );

  const addSecaMeasurement = useCallback(
    (entry) => {
      persist((prev) => {
        const newLog = {
          id: `seca_${Date.now()}`,
          date: entry.date || formatDateKey(new Date()),
          weight: Number(entry.weight),
          bfPct: Number(entry.bfPct),
          smm: Number(entry.smm),
          notes: entry.notes || '',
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
        secaLogs: (prev.secaLogs || []).filter((s) => s.id !== secaId),
      }));
    },
    [persist]
  );

  const saveCustomFood = useCallback(
    (food) => {
      persist((prev) => {
        const existingIdx = (prev.customFoods || []).findIndex(
          (f) => f.id === food.id || f.name.toLowerCase() === food.name.toLowerCase()
        );
        const normalized = {
          id: food.id || `food_${Date.now()}`,
          name: food.name.trim(),
          brand: food.brand || 'Eigene DB',
          kcalPer100g: Math.round(Number(food.kcalPer100g) || 0),
          proteinPer100g: Number((Number(food.proteinPer100g) || 0).toFixed(1)),
          carbsPer100g: Number((Number(food.carbsPer100g) || 0).toFixed(1)),
          fatPer100g: Number((Number(food.fatPer100g) || 0).toFixed(1)),
          favorite: Boolean(food.favorite),
        };
        const nextFoods = [...(prev.customFoods || [])];
        if (existingIdx >= 0) {
          nextFoods[existingIdx] = normalized;
        } else {
          nextFoods.unshift(normalized);
        }
        return { ...prev, customFoods: nextFoods };
      });
    },
    [persist]
  );

  const deleteCustomFood = useCallback(
    (foodId) => {
      persist((prev) => ({
        ...prev,
        customFoods: (prev.customFoods || []).filter((f) => f.id !== foodId),
      }));
    },
    [persist]
  );

  const toggleFoodFavorite = useCallback(
    (foodId) => {
      persist((prev) => ({
        ...prev,
        customFoods: (prev.customFoods || []).map((f) =>
          f.id === foodId ? { ...f, favorite: !f.favorite } : f
        ),
      }));
    },
    [persist]
  );

  const saveRecipe = useCallback(
    (recipe) => {
      persist((prev) => {
        const normalized = {
          id: recipe.id || `recipe_${Date.now()}`,
          name: recipe.name.trim(),
          servings: Math.max(1, Number(recipe.servings) || 1),
          totalKcal: Math.round(Number(recipe.totalKcal) || 0),
          totalProtein: Number((Number(recipe.totalProtein) || 0).toFixed(1)),
          totalCarbs: Number((Number(recipe.totalCarbs) || 0).toFixed(1)),
          totalFat: Number((Number(recipe.totalFat) || 0).toFixed(1)),
          notes: recipe.notes || '',
        };
        const nextRecipes = [
          normalized,
          ...(prev.recipes || []).filter((r) => r.id !== normalized.id),
        ];
        return { ...prev, recipes: nextRecipes };
      });
    },
    [persist]
  );

  const deleteRecipe = useCallback(
    (recipeId) => {
      persist((prev) => ({
        ...prev,
        recipes: (prev.recipes || []).filter((r) => r.id !== recipeId),
      }));
    },
    [persist]
  );

  return (
    <AppContext.Provider
      value={{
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
        updateDayMeta,
        updateBiometrics,
        updatePhaseConfig,
        addSecaMeasurement,
        deleteSecaMeasurement,
        saveCustomFood,
        deleteCustomFood,
        toggleFoodFavorite,
        saveRecipe,
        deleteRecipe,
        refreshData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
