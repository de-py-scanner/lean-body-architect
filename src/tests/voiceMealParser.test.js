import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  detectMealSlot,
  splitTranscriptIntoClauses,
  parseFoodClause,
  parseVoiceMealLocal,
  testGeminiApiKey,
  parseVoiceMealWithGemini,
  saveGeminiModel,
  loadGeminiModel,
} from '../utils/voiceMealParser';
import { DEFAULT_FOOD_LIBRARY } from '../utils/storage';

describe('Voice-to-Macros Parser', () => {
  it('detects German meal slots accurately', () => {
    expect(detectMealSlot('Frühstück: 250g Magerquark und 1 Banane')).toBe('Frühstück');
    expect(detectMealSlot('Zum Mittagessen hatte ich Hähnchen mit Reis')).toBe('Mittagessen');
    expect(detectMealSlot('Post-Workout 30g Whey und Banane')).toBe('Post-Workout');
    expect(detectMealSlot('Abendessen 250g Quark')).toBe('Abendessen');
  });

  it('splits spoken German utterances and converts number words & piece units', () => {
    const clauses = splitTranscriptIntoClauses(
      'Frühstück: 250 Gramm Magerquark, drei Eier und 1 Banane'
    );
    expect(clauses.length).toBe(3);

    const c1 = parseFoodClause(clauses[0]);
    expect(c1.estimatedGrams).toBe(250);
    expect(c1.foodQuery.toLowerCase()).toContain('magerquark');

    const c2 = parseFoodClause(clauses[1]);
    expect(c2.estimatedGrams).toBe(180); // 3 eggs * 60g

    const c3 = parseFoodClause(clauses[2]);
    expect(c3.estimatedGrams).toBe(120); // 1 banana * 120g
  });

  it('resolves local database foods and calculates exact macro totals', async () => {
    const mockOff = async () => [];
    const result = await parseVoiceMealLocal({
      transcript: 'Frühstück: 250g Magerquark, 80g Haferflocken und 1 Banane',
      customFoods: DEFAULT_FOOD_LIBRARY,
      searchOffFn: mockOff,
    });

    expect(result.mealSlot).toBe('Frühstück');
    expect(result.items.length).toBe(3);

    // 250g Magerquark -> 168 kcal, 30g P
    expect(result.items[0].name).toContain('Magerquark');
    expect(result.items[0].kcal).toBe(168);
    expect(result.items[0].protein).toBe(30);

    // 80g Haferflocken -> 298 kcal, 10.8g P
    expect(result.items[1].name).toContain('Haferflocken');
    expect(result.items[1].kcal).toBe(298);

    // 1 Banane (120g) -> 107 kcal
    expect(result.items[2].name).toContain('Banane');
    expect(result.items[2].kcal).toBe(107);
  });

  it('handles "eine/einen" without gluing to the next word (fixes 1Banane bug)', async () => {
    const mockOff = async () => [];
    const clauses = splitTranscriptIntoClauses('Frühstück: drei Eier und eine Banane');
    expect(clauses[1]).toMatch(/^1\s+Banane$/i);

    const parsed = parseFoodClause(clauses[1]);
    expect(parsed.quantity).toBe(1);
    expect(parsed.foodQuery).toBe('Banane');
    expect(parsed.estimatedGrams).toBe(120);

    const result = await parseVoiceMealLocal({
      transcript: 'Snack: eine Banane',
      customFoods: DEFAULT_FOOD_LIBRARY,
      searchOffFn: mockOff,
    });
    expect(result.items[0].name).toContain('Banane');
    expect(result.items[0].grams).toBe(120);
  });

  it('uses word boundaries for piece weights so "ei" never matches Reis, Fleisch or Eis', () => {
    expect(parseFoodClause('1 Ei').estimatedGrams).toBe(60);
    expect(parseFoodClause('2 Eier').estimatedGrams).toBe(120);
    expect(parseFoodClause('1 Reis').estimatedGrams).toBe(100);
    expect(parseFoodClause('1 Fleisch').estimatedGrams).toBe(100);
    expect(parseFoodClause('1 Eis').estimatedGrams).toBe(100);
  });
});

describe('Gemini API Security & 404 Auto-Discovery Fallback', () => {
  const createMemoryStorage = () => {
    const store = new Map();
    return {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('testGeminiApiKey sends x-goog-api-key header (never ?key=) and falls back on 404', async () => {
    const calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      calls.push({ url: String(url), init });
      if (calls.length === 1) {
        return { ok: false, status: 404, json: async () => ({ error: { message: 'Not found' } }) };
      }
      if (calls.length === 2) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            models: [
              {
                name: 'models/gemini-2.5-flash',
                supportedGenerationMethods: ['generateContent'],
              },
              {
                name: 'models/gemini-2.5-flash-lite',
                supportedGenerationMethods: ['generateContent'],
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ candidates: [] }) };
    });

    const result = await testGeminiApiKey('secret-test-key', 'retired-flash-model');
    expect(result.ok).toBe(true);
    expect(result.model).toBe('gemini-2.5-flash');
    expect(loadGeminiModel()).toBe('gemini-2.5-flash');
    expect(calls.length).toBe(3);

    for (const call of calls) {
      expect(call.url).not.toContain('?key=');
      expect(call.url).not.toContain('secret-test-key');
      expect(call.init.headers?.['x-goog-api-key']).toBe('secret-test-key');
    }
    expect(calls[1].url).toBe('https://generativelanguage.googleapis.com/v1beta/models');
    expect(calls[2].url).toContain('gemini-2.5-flash:generateContent');
  });

  it('parseVoiceMealWithGemini sends x-goog-api-key header (never ?key=) and recovers on 404', async () => {
    saveGeminiModel('retired-voice-model');
    const calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      calls.push({ url: String(url), init });
      if (calls.length === 1) {
        return { ok: false, status: 404, text: async () => 'model not found' };
      }
      if (calls.length === 2) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            models: [
              {
                name: 'models/gemini-3.0-flash',
                supportedGenerationMethods: ['generateContent'],
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      mealSlot: 'Frühstück',
                      items: [
                        {
                          name: 'Magerquark (0,2%)',
                          amountLabel: '250g',
                          grams: 250,
                          kcal: 168,
                          protein: 30,
                          carbs: 10.3,
                          fat: 0.5,
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      };
    });

    const result = await parseVoiceMealWithGemini({
      transcript: 'Frühstück: 250g Magerquark',
      apiKey: 'voice-secret-key',
      customFoods: DEFAULT_FOOD_LIBRARY,
    });

    expect(result.engine).toBe('gemini-3.0-flash');
    expect(loadGeminiModel()).toBe('gemini-3.0-flash');
    expect(result.mealSlot).toBe('Frühstück');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].source).toBe('gemini-3.0-flash');
    expect(calls.length).toBe(3);

    for (const call of calls) {
      expect(call.url).not.toContain('?key=');
      expect(call.url).not.toContain('voice-secret-key');
      expect(call.init.headers?.['x-goog-api-key']).toBe('voice-secret-key');
    }
    expect(calls[1].url).toBe('https://generativelanguage.googleapis.com/v1beta/models');
    expect(calls[2].url).toContain('gemini-3.0-flash:generateContent');
  });
});
