import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  STORAGE_KEY,
  loadData,
  saveData,
  importDataFromJson,
  exportLogsAsCsv,
} from '../utils/storage';
import {
  loadSyncConfig,
  saveSyncConfig,
  buildSyncPayload,
  mergeRemotePayload,
  performCloudSync,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from '../utils/cloudSync';
import { searchOpenFoodFacts } from '../utils/openFoodFacts';
import { aggregateYear } from '../utils/progressAggregator';
import { DEFAULT_BIOMETRICS } from '../utils/tdeeEngine';

const createMemoryStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    key: (index) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
};

describe('Cloud Sync, Storage, OpenFoodFacts & Year Aggregation', () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockStorage);
    if (typeof window !== 'undefined') {
      Object.defineProperty(window, 'localStorage', {
        value: mockStorage,
        configurable: true,
        writable: true,
      });
    }
    vi.restoreAllMocks();
  });

  describe('storage.js', () => {
    it('initializes and normalizes deletedIds safely for legacy data', () => {
      const initial = loadData();
      expect(initial.deletedIds).toEqual({
        meals: [],
        customFoods: [],
        recipes: [],
        secaLogs: [],
      });

      // Legacy snapshot without deletedIds and with dummy seca_initial
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          biometrics: { ...DEFAULT_BIOMETRICS },
          dailyLogs: {},
          secaLogs: [
            { id: 'seca_initial', date: '2026-01-01', weight: 90 },
            { id: 'seca_real', date: '2026-02-01', weight: 88 },
          ],
        })
      );

      const loaded = loadData();
      expect(loaded.deletedIds).toEqual({
        meals: [],
        customFoods: [],
        recipes: [],
        secaLogs: [],
      });
      expect(loaded.secaLogs.map((s) => s.id)).toEqual(['seca_real']);
    });

    it('importDataFromJson strips legacy seca_initial and normalizes deletedIds', () => {
      const imported = importDataFromJson(
        JSON.stringify({
          biometrics: { ...DEFAULT_BIOMETRICS, weight: 86 },
          secaLogs: [
            { id: 'seca_initial', date: '2026-01-01', weight: 90 },
            { id: 'seca_1', date: '2026-03-01', weight: 86 },
          ],
          deletedIds: {
            meals: ['m1', 'm1', ''],
            recipes: ['r1'],
          },
        })
      );

      expect(imported.secaLogs.map((s) => s.id)).toEqual(['seca_1']);
      expect(imported.deletedIds).toEqual({
        meals: ['m1'],
        customFoods: [],
        recipes: ['r1'],
        secaLogs: [],
      });

      const reloaded = loadData();
      expect(reloaded.secaLogs.map((s) => s.id)).toEqual(['seca_1']);
      expect(reloaded.deletedIds.meals).toEqual(['m1']);
    });

    it('exportLogsAsCsv formats German Excel CSV with UTF-8 BOM, semicolons, and comma decimals', async () => {
      saveData({
        ...loadData(),
        dailyLogs: {
          '2026-12-14': {
            date: '2026-12-14',
            isTrainingDay: true,
            steps: 10500,
            meals: [
              {
                id: 'm1',
                mealSlot: 'Frühstück',
                name: 'Hähnchenbrust & Gemüse',
                amountLabel: '250g',
                kcal: 275.4,
                protein: 57.5,
                carbs: 3.2,
                fat: 3.75,
              },
            ],
          },
        },
      });

      let capturedBlob = null;
      const origCreateObjectURL = URL.createObjectURL;
      const origRevokeObjectURL = URL.revokeObjectURL;
      URL.createObjectURL = vi.fn((blob) => {
        capturedBlob = blob;
        return 'blob:mock';
      });
      URL.revokeObjectURL = vi.fn();
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      try {
        exportLogsAsCsv();
        expect(clickSpy).toHaveBeenCalledTimes(1);
        expect(capturedBlob).not.toBeNull();

        const buffer = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(capturedBlob);
        });
        const bytes = new Uint8Array(buffer);
        // UTF-8 BOM: 0xEF 0xBB 0xBF
        expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);

        const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
        const lines = text.split('\n');
        expect(lines[0]).toBe('\uFEFFDate;DayType;Steps;MealSlot;Food;Amount;kcal;Protein_g;Carbs_g;Fat_g');
        expect(lines[1]).toBe(
          '2026-12-14;Trainingstag;10500;Frühstück;"Hähnchenbrust & Gemüse";"250g";275;57,5;3,2;3,8'
        );
      } finally {
        URL.createObjectURL = origCreateObjectURL;
        URL.revokeObjectURL = origRevokeObjectURL;
      }
    });
  });

  describe('cloudSync.js mergeRemotePayload', () => {
    it('propagates tombstone deletions across meals, recipes, secaLogs, and customFoods without resurrection', () => {
      saveData({
        ...loadData(),
        dailyLogs: {
          '2026-12-14': {
            date: '2026-12-14',
            isTrainingDay: false,
            steps: 8000,
            meals: [
              { id: 'meal_keep', name: 'Haferflocken', kcal: 300, protein: 10, carbs: 50, fat: 5 },
              { id: 'meal_del_remote', name: 'Remote Deleted', kcal: 200, protein: 5, carbs: 20, fat: 10 },
            ],
          },
          '2026-12-10': {
            date: '2026-12-10',
            isTrainingDay: false,
            steps: 7000,
            meals: [
              { id: 'meal_del_local_day', name: 'Deleted on remote from local-only day', kcal: 150, protein: 5, carbs: 10, fat: 5 },
            ],
          },
        },
        customFoods: [
          { id: 'food_keep', name: 'Keep Food', kcalPer100g: 100 },
          { id: 'food_del', name: 'Deleted Food', kcalPer100g: 200 },
        ],
        recipes: [
          { id: 'rec_keep', name: 'Keep Recipe', totalKcal: 400 },
          { id: 'rec_del', name: 'Deleted Recipe', totalKcal: 500 },
        ],
        secaLogs: [
          { id: 'seca_keep', date: '2026-12-01', weight: 88 },
          { id: 'seca_del', date: '2026-11-01', weight: 89 },
        ],
        deletedIds: {
          meals: ['meal_del_local'],
          customFoods: ['food_del'],
          recipes: [],
          secaLogs: ['seca_del'],
        },
      });

      const res = mergeRemotePayload({
        data: {
          dailyLogs: {
            '2026-12-14': {
              date: '2026-12-14',
              isTrainingDay: false,
              steps: 8000,
              meals: [
                { id: 'meal_del_local', name: 'Should Not Resurrect', kcal: 500, protein: 20, carbs: 60, fat: 15 },
                { id: 'meal_new', name: 'New Remote Meal', kcal: 250, protein: 25, carbs: 10, fat: 5 },
              ],
            },
          },
          customFoods: [
            { id: 'food_del', name: 'Zombie Food', kcalPer100g: 200 },
            { id: 'food_new', name: 'New Food', kcalPer100g: 150 },
          ],
          recipes: [
            { id: 'rec_del', name: 'Zombie Recipe', totalKcal: 500 },
          ],
          secaLogs: [
            { id: 'seca_del', date: '2026-11-01', weight: 89 },
            { id: 'seca_initial', date: '2026-01-01', weight: 95 },
          ],
          deletedIds: {
            meals: ['meal_del_remote', 'meal_del_local_day'],
            customFoods: [],
            recipes: ['rec_del'],
            secaLogs: [],
          },
        },
      });

      expect(res.mergedDays).toBe(2);
      const merged = loadData();
      expect(merged.dailyLogs['2026-12-14'].meals.map((m) => m.id)).toEqual(['meal_keep', 'meal_new']);
      expect(merged.dailyLogs['2026-12-10'].meals).toEqual([]);
      expect(merged.customFoods.map((f) => f.id)).toEqual(['food_keep', 'food_new']);
      expect(merged.recipes.map((r) => r.id)).toEqual(['rec_keep']);
      expect(merged.secaLogs.map((s) => s.id)).toEqual(['seca_keep']);
      expect(merged.deletedIds.meals.sort()).toEqual(['meal_del_local', 'meal_del_local_day', 'meal_del_remote']);
      expect(merged.deletedIds.customFoods).toEqual(['food_del']);
      expect(merged.deletedIds.recipes).toEqual(['rec_del']);
      expect(merged.deletedIds.secaLogs).toEqual(['seca_del']);
    });

    it('lets newer updatedAt edits win on meals, recipes, customFoods, and secaLogs', () => {
      saveData({
        ...loadData(),
        dailyLogs: {
          '2026-12-14': {
            date: '2026-12-14',
            isTrainingDay: false,
            steps: 9000,
            meals: [
              { id: 'm_remote_newer', name: 'Old Name', kcal: 200, updatedAt: '2026-12-14T10:00:00.000Z' },
              { id: 'm_local_newer', name: 'New Local Name', kcal: 350, updatedAt: '2026-12-14T12:00:00.000Z' },
            ],
          },
        },
        recipes: [
          { id: 'r_1', name: 'Old Recipe', totalKcal: 400, updatedAt: '2026-12-14T08:00:00.000Z' },
          { id: 'r_2', name: 'New Local Recipe', totalKcal: 600, updatedAt: '2026-12-14T14:00:00.000Z' },
        ],
        customFoods: [
          { id: 'f_1', name: 'Old Food', kcalPer100g: 100 },
        ],
        secaLogs: [
          { id: 's_1', date: '2026-12-14', weight: 88.5, updatedAt: '2026-12-14T07:00:00.000Z' },
        ],
      });

      mergeRemotePayload({
        data: {
          dailyLogs: {
            '2026-12-14': {
              date: '2026-12-14',
              isTrainingDay: false,
              steps: 9000,
              meals: [
                { id: 'm_remote_newer', name: 'Updated Remote Name', kcal: 260, updatedAt: '2026-12-14T11:00:00.000Z' },
                { id: 'm_local_newer', name: 'Stale Remote Name', kcal: 100, updatedAt: '2026-12-14T09:00:00.000Z' },
              ],
            },
          },
          recipes: [
            { id: 'r_1', name: 'Updated Remote Recipe', totalKcal: 450, updatedAt: '2026-12-14T09:00:00.000Z' },
            { id: 'r_2', name: 'Stale Remote Recipe', totalKcal: 300, updatedAt: '2026-12-14T10:00:00.000Z' },
          ],
          customFoods: [
            { id: 'f_1', name: 'Updated Food', kcalPer100g: 120, updatedAt: '2026-12-14T10:00:00.000Z' },
          ],
          secaLogs: [
            { id: 's_1', date: '2026-12-14', weight: 88.1, updatedAt: '2026-12-14T09:00:00.000Z' },
          ],
        },
      });

      const merged = loadData();
      const meals = merged.dailyLogs['2026-12-14'].meals;
      expect(meals.find((m) => m.id === 'm_remote_newer').name).toBe('Updated Remote Name');
      expect(meals.find((m) => m.id === 'm_remote_newer').kcal).toBe(260);
      expect(meals.find((m) => m.id === 'm_local_newer').name).toBe('New Local Name');
      expect(meals.find((m) => m.id === 'm_local_newer').kcal).toBe(350);

      expect(merged.recipes.find((r) => r.id === 'r_1').name).toBe('Updated Remote Recipe');
      expect(merged.recipes.find((r) => r.id === 'r_2').name).toBe('New Local Recipe');
      expect(merged.customFoods.find((f) => f.id === 'f_1').name).toBe('Updated Food');
      expect(merged.secaLogs.find((s) => s.id === 's_1').weight).toBe(88.1);
    });

    it('merges biometrics, phaseConfig, and daily isTrainingDay/steps by timestamp with safe fallbacks', () => {
      saveData({
        ...loadData(),
        biometrics: { ...DEFAULT_BIOMETRICS, weight: 87, updatedAt: '2026-12-14T10:00:00.000Z' },
        phaseConfig: { phase: 'cut', proteinFactor: 2.2, updatedAt: '2026-12-14T12:00:00.000Z' },
        dailyLogs: {
          '2026-12-14': {
            date: '2026-12-14',
            isTrainingDay: false,
            steps: 9000,
            metaUpdatedAt: '2026-12-14T10:00:00.000Z',
            meals: [],
          },
          '2026-12-15': {
            date: '2026-12-15',
            isTrainingDay: true,
            steps: 6500,
            meals: [],
          },
        },
      });

      mergeRemotePayload({
        data: {
          biometrics: { ...DEFAULT_BIOMETRICS, weight: 85.5, updatedAt: '2026-12-14T11:00:00.000Z' },
          // No updatedAt on remote phaseConfig -> must keep local
          phaseConfig: { phase: 'lean_bulk', proteinFactor: 1.8 },
          dailyLogs: {
            '2026-12-14': {
              date: '2026-12-14',
              isTrainingDay: true,
              steps: 7500,
              metaUpdatedAt: '2026-12-14T12:00:00.000Z',
              meals: [],
            },
            '2026-12-15': {
              date: '2026-12-15',
              isTrainingDay: false,
              steps: 11200,
              meals: [],
            },
          },
        },
      });

      const merged = loadData();
      expect(merged.biometrics.weight).toBe(85.5);
      expect(merged.phaseConfig.phase).toBe('cut');
      expect(merged.phaseConfig.proteinFactor).toBe(2.2);

      // Day 14: remote metaUpdatedAt is newer -> remote isTrainingDay AND steps win
      expect(merged.dailyLogs['2026-12-14'].isTrainingDay).toBe(true);
      expect(merged.dailyLogs['2026-12-14'].steps).toBe(7500);
      expect(merged.dailyLogs['2026-12-14'].metaUpdatedAt).toBe('2026-12-14T12:00:00.000Z');

      // Day 15: neither has metaUpdatedAt -> keep local isTrainingDay, Math.max for steps
      expect(merged.dailyLogs['2026-12-15'].isTrainingDay).toBe(true);
      expect(merged.dailyLogs['2026-12-15'].steps).toBe(11200);
    });

    it('reads version from stored data in buildSyncPayload', () => {
      saveData({ ...loadData(), version: '0.6.0' });
      const payload = buildSyncPayload();
      expect(payload.version).toBe('0.6.0');
    });

    it('supports optional gdriveSecret in config, GET query, POST payload, and keeps GAS template 1:1 with file', async () => {
      expect(loadSyncConfig().gdriveSecret).toBe('');
      saveSyncConfig({
        provider: 'gdrive_webhook',
        gdriveWebhookUrl: 'https://script.google.com/macros/s/demo/exec',
        gdriveSecret: 'my-secret-token',
      });

      const fetchMock = vi.fn(async (_url, options) => {
        if (options.method === 'GET') {
          return {
            ok: true,
            text: async () => JSON.stringify({ data: { dailyLogs: {} } }),
          };
        }
        return {
          ok: true,
          text: async () => JSON.stringify({ status: 'ok' }),
        };
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await performCloudSync();
      expect(result.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][0]).toContain('&token=my-secret-token');
      const postedBody = JSON.parse(fetchMock.mock.calls[1][1].body);
      expect(postedBody.secret).toBe('my-secret-token');

      // Verify 1:1 parity between template and google-drive-sync.gs
      const gsPath = path.resolve(process.cwd(), 'google-drive-sync.gs');
      const gsContent = fs.readFileSync(gsPath, 'utf8').trim();
      expect(GOOGLE_APPS_SCRIPT_TEMPLATE.trim()).toBe(gsContent);
      expect(gsContent).toContain("const SYNC_SECRET = '';");
      expect(gsContent).toContain('function doGet(e)');
      expect(gsContent).toContain('function doPost(e)');
      expect(gsContent).toContain('function testDoPost()');
    });
  });

  describe('openFoodFacts.js', () => {
    it('separates cache entries by pageSize so pageSize=3 never poisons pageSize=12', async () => {
      const fetchMock = vi.fn(async (url) => {
        const parsed = new URL(url);
        const size = Number(parsed.searchParams.get('page_size'));
        const products = Array.from({ length: size }, (_, i) => ({
          code: `1000${i}`,
          product_name: `Hafer ${i}`,
          nutriments: { 'energy-kcal_100g': 370, proteins_100g: 13, carbohydrates_100g: 58, fat_100g: 7 },
        }));
        return {
          ok: true,
          json: async () => ({ products }),
        };
      });
      vi.stubGlobal('fetch', fetchMock);

      const voiceResults = await searchOpenFoodFacts('Hafer', 3);
      expect(voiceResults).toHaveLength(3);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const loggerResults = await searchOpenFoodFacts('Hafer', 12);
      expect(loggerResults).toHaveLength(12);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // Subsequent calls hit their respective caches
      expect(await searchOpenFoodFacts('Hafer', 3)).toHaveLength(3);
      expect(await searchOpenFoodFacts('Hafer', 12)).toHaveLength(12);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('progressAggregator.js', () => {
    it('returns accurate totalTrainingDays in aggregateYear across multiple months', () => {
      const logs = {
        '2026-01-05': {
          date: '2026-01-05',
          isTrainingDay: true,
          steps: 10000,
          meals: [{ id: '1', kcal: 2400, protein: 180, carbs: 240, fat: 70 }],
        },
        '2026-01-06': {
          date: '2026-01-06',
          isTrainingDay: false,
          steps: 10000,
          meals: [{ id: '2', kcal: 2000, protein: 170, carbs: 160, fat: 70 }],
        },
        '2026-03-10': {
          date: '2026-03-10',
          isTrainingDay: true,
          steps: 11000,
          meals: [{ id: '3', kcal: 2500, protein: 190, carbs: 250, fat: 70 }],
        },
        '2026-03-12': {
          date: '2026-03-12',
          isTrainingDay: true,
          steps: 9000,
          meals: [{ id: '4', kcal: 2300, protein: 175, carbs: 220, fat: 65 }],
        },
      };

      const year = aggregateYear(2026, logs, DEFAULT_BIOMETRICS, {
        phase: 'cut',
        proteinFactor: 2.15,
        fatGramsRest: 75,
        fatGramsTrain: 65,
      });

      expect(year.totalLoggedDays).toBe(4);
      expect(year.totalTrainingDays).toBe(3);
      expect(year.months[0].trainingDays).toBe(1);
      expect(year.months[2].trainingDays).toBe(2);
    });
  });
});
