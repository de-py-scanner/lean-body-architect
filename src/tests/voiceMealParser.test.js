import { describe, it, expect } from 'vitest';
import {
  detectMealSlot,
  splitTranscriptIntoClauses,
  parseFoodClause,
  parseVoiceMealLocal,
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
