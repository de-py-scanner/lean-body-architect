/**
 * Hybrid Voice-to-Macros Meal Parser
 * 1. Gemini Mode (when user configures their own Gemini API Key in Settings):
 *    Uses gemini-3.5-flash (or auto-discovered Flash model) with strict JSON schema output + local food/recipe context.
 * 2. Local + Open Food Facts Fallback (free, zero API key required):
 *    Parses German spoken meal descriptions ("Frühstück: 250g Magerquark, 3 Eier und 1 Banane"),
 *    detects meal slot, converts German number words & piece units, matches local DB / recipes,
 *    and queries Open Food Facts for unknown items.
 */

import { searchOpenFoodFacts } from './openFoodFacts';

const GEMINI_KEY_STORAGE = 'lba_gemini_api_key';
const GEMINI_MODEL_STORAGE = 'lba_gemini_model';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';

export const loadGeminiModel = () => {
  try {
    return (localStorage.getItem(GEMINI_MODEL_STORAGE) || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
};

export const saveGeminiModel = (model) => {
  const clean = String(model || '').trim() || DEFAULT_GEMINI_MODEL;
  try {
    localStorage.setItem(GEMINI_MODEL_STORAGE, clean);
  } catch {
    // ignore storage errors in restricted or non-browser environments
  }
  return clean;
};

export const loadGeminiApiKey = () => {
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
};

export const saveGeminiApiKey = (apiKey) => {
  const clean = String(apiKey || '').trim();
  if (!clean) {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
    return '';
  }
  localStorage.setItem(GEMINI_KEY_STORAGE, clean);
  return clean;
};

const discoverAvailableFlashModel = async (key) => {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: {
        'x-goog-api-key': key,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const models = (data.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          /gemini/i.test(m.name || '')
      )
      .map((m) => m.name.replace(/^models\//, ''));

    // Prefer newest flash model (e.g. gemini-3.5-flash, gemini-3.0-flash, etc.)
    const flashModels = models.filter((name) => /flash/i.test(name) && !/lite|8b|thinking/i.test(name));
    const candidates = flashModels.length > 0 ? flashModels : models;
    candidates.sort().reverse();
    return candidates[0] || null;
  } catch {
    return null;
  }
};

/**
 * Shared Gemini generateContent request with header-based auth and 404 model auto-discovery fallback
 */
const requestGeminiGenerate = async (key, modelName, body) => {
  let activeModel = String(modelName || '').trim() || DEFAULT_GEMINI_MODEL;

  const postGenerate = async (targetModel) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify(body),
    });
  };

  let res = await postGenerate(activeModel);
  if (res.status === 404) {
    const discovered = await discoverAvailableFlashModel(key);
    if (discovered && discovered !== activeModel) {
      activeModel = saveGeminiModel(discovered);
      res = await postGenerate(activeModel);
    }
  }

  return { res, model: activeModel };
};

/**
 * Live connectivity test for a user's Gemini API key (default: gemini-3.5-flash)
 * Auto-discovers an available Flash model if the configured slug returns 404.
 */
export const testGeminiApiKey = async (apiKey, modelOverride = null) => {
  const key = String(apiKey || loadGeminiApiKey()).trim();
  if (!key) {
    return { ok: false, message: 'Bitte zuerst einen Gemini API-Key eintragen.' };
  }
  let activeModel = (modelOverride || loadGeminiModel()).trim() || DEFAULT_GEMINI_MODEL;

  try {
    const result = await requestGeminiGenerate(key, activeModel, {
      contents: [{ parts: [{ text: 'Antworte nur mit OK.' }] }],
      generationConfig: { maxOutputTokens: 8, temperature: 0 },
    });
    activeModel = result.model;
    const res = result.res;

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson?.error?.message) detail = errJson.error.message;
      } catch {
        // ignore JSON parse error
      }
      return { ok: false, model: activeModel, message: `Verbindung fehlgeschlagen (${activeModel}): ${detail}` };
    }
    return {
      ok: true,
      model: activeModel,
      message: `✅ Verbunden mit ${activeModel}! Voice-KI ist einsatzbereit.`,
    };
  } catch (err) {
    return { ok: false, model: activeModel, message: `Netzwerkfehler: ${err.message || 'Unbekannt'}` };
  }
};

const SLOT_PATTERNS = [
  { slot: 'Frühstück', regex: /\b(frühstück|morgens|zum frühstück)\b/i },
  { slot: 'Mittagessen', regex: /\b(mittagessen|mittags|zum mittag|mittag)\b/i },
  { slot: 'Pre-Workout', regex: /\b(pre[\s-]?workout|vorm training|vor dem training)\b/i },
  { slot: 'Post-Workout', regex: /\b(post[\s-]?workout|nachm training|nach dem training)\b/i },
  { slot: 'Abendessen', regex: /\b(abendessen|abends|zum abend|abendbrot)\b/i },
  { slot: 'Snack', regex: /\b(snack|zwischendurch|zwischenmahlzeit)\b/i },
];

export const detectMealSlot = (text, fallbackSlot = 'Mahlzeit') => {
  const input = String(text || '');
  for (const entry of SLOT_PATTERNS) {
    if (entry.regex.test(input)) return entry.slot;
  }
  return fallbackSlot;
};

const GERMAN_NUMBERS = {
  ein: 1,
  eine: 1,
  einen: 1,
  einem: 1,
  einer: 1,
  halbe: 0.5,
  halben: 0.5,
  halbes: 0.5,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
};

const DEFAULT_PIECE_WEIGHTS_G = [
  { regex: /\bei(er|ern)?\b/i, grams: 60 },
  { regex: /\bhühnerei(er)?\b/i, grams: 60 },
  { regex: /\bbananen?\b/i, grams: 120 },
  { regex: /\bäpfel|\bapfel\b/i, grams: 150 },
  { regex: /\bscheiben?\b/i, grams: 45 },
  { regex: /\bbrötchen\b/i, grams: 65 },
  { regex: /\bscoops?\b/i, grams: 30 },
  { regex: /\besslöffel\b/i, grams: 15 },
  { regex: /\bteelöffel\b/i, grams: 5 },
  { regex: /\blöffel\b/i, grams: 15 },
  { regex: /\bbecher\b/i, grams: 250 },
  { regex: /\bpackung(en)?\b/i, grams: 250 },
  { regex: /\bwhey\b/i, grams: 30 },
  { regex: /\bshakes?\b/i, grams: 30 },
];

const guessUnitGrams = (foodName, unit) => {
  const u = (unit || '').toLowerCase();
  if (u === 'g' || u === 'gr' || u === 'gramm' || u === 'ml') return 1;
  if (u === 'kg' || u === 'l' || u === 'liter') return 1000;
  if (u === 'el' || u === 'esslöffel') return 15;
  if (u === 'tl' || u === 'teelöffel') return 5;
  if (u === 'scoop' || u === 'messlöffel') return 30;
  if (u === 'becher') return 250;
  if (u === 'scheibe' || u === 'scheiben') return 45;

  const name = String(foodName || '');
  for (const item of DEFAULT_PIECE_WEIGHTS_G) {
    if (item.regex.test(name)) return item.grams;
  }
  return 100;
};

/**
 * Strip leading meal-slot phrasing and split German utterance into food clauses
 */
export const splitTranscriptIntoClauses = (transcript) => {
  let cleaned = String(transcript || '')
    .replace(/\b(zum\s+)?(frühstück|mittagessen|mittag|abendessen|abendbrot|pre[\s-]?workout|post[\s-]?workout|snack)\s*(hatte ich|habe ich|gab es|gegessen|:|-)?/gi, ' ')
    .replace(/\b(ich habe|ich hatte|gegessen|getrunken|dazu noch|außerdem|noch|einen|eine|einem)\b/gi, (m) => {
      // Keep "eine/einen" as "1 " (with trailing space so it never glues to the next word like "1Banane")
      if (/^(eine|einen)$/i.test(m)) return '1 ';
      return ' ';
    });

  return cleaned
    .split(/(?:,|;|\bund\b|\bplus\b|\bsowie\b|\+)/i)
    .map((part) => part.replace(/^[\s:.-]+|[\s:.-]+$/g, '').trim())
    .filter((part) => part.length >= 2);
};

/**
 * Parse one German food clause into { quantity, unit, foodQuery, estimatedGrams, amountLabel }
 */
export const parseFoodClause = (clause) => {
  const normalized = clause
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\b(ein|eine|einen|halbe|halben|halbes|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)\b/gi, (word) => {
      const val = GERMAN_NUMBERS[word.toLowerCase()];
      return val !== undefined ? String(val) : word;
    })
    .trim();

  const match = normalized.match(
    /^(\d+(?:\.\d+)?)\s*(kg|g|gr|gramm|ml|l|liter|stück|stk|scheiben|scheibe|becher|scoop|messlöffel|esslöffel|el|teelöffel|tl|portionen|portion)?\s+(.+)$/i
  );

  if (match) {
    const qty = Number(match[1]) || 1;
    const unit = (match[2] || '').toLowerCase();
    const foodQuery = match[3].trim();
    const gramsPerUnit = guessUnitGrams(foodQuery, unit);
    const estimatedGrams = Math.max(1, Math.round(qty * gramsPerUnit));
    const amountLabel =
      unit === 'g' || unit === 'gr' || unit === 'gramm'
        ? `${estimatedGrams}g`
        : unit
        ? `${qty} ${unit} (~${estimatedGrams}g)`
        : `${qty}x (~${estimatedGrams}g)`;

    return { quantity: qty, unit, foodQuery, estimatedGrams, amountLabel };
  }

  return {
    quantity: 1,
    unit: '',
    foodQuery: normalized,
    estimatedGrams: 100,
    amountLabel: '100g (geschätzt)',
  };
};

const findBestLocalFood = (foodQuery, customFoods = []) => {
  const q = foodQuery.toLowerCase();
  // Exact or substring match
  const exact = customFoods.find((f) => f.name.toLowerCase().includes(q));
  if (exact) return exact;

  // Token overlap match (e.g., "eier" -> "Hühnerei", "quark" -> "Magerquark", "reis" -> "Basmatireis")
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  let best = null;
  let bestScore = 0;

  for (const food of customFoods) {
    const hay = `${food.name} ${food.brand || ''}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      const stem = token.replace(/(en|er|e|n|s)$/, '');
      if (hay.includes(token)) score += 2;
      else if (stem.length >= 2 && hay.includes(stem)) score += 1.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = food;
    }
  }
  return bestScore >= 1.5 ? best : null;
};

/**
 * Local + Open Food Facts Parser (Zero API Key)
 */
export const parseVoiceMealLocal = async ({
  transcript,
  customFoods = [],
  defaultMealSlot = 'Mittagessen',
  searchOffFn = searchOpenFoodFacts,
}) => {
  const mealSlot = detectMealSlot(transcript, defaultMealSlot);
  const clauses = splitTranscriptIntoClauses(transcript);
  const items = [];

  for (const clause of clauses) {
    const parsed = parseFoodClause(clause);
    if (!parsed.foodQuery) continue;

    const localMatch = findBestLocalFood(parsed.foodQuery, customFoods);
    if (localMatch) {
      const factor = parsed.estimatedGrams / 100;
      items.push({
        id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: localMatch.name,
        amountLabel: parsed.amountLabel,
        grams: parsed.estimatedGrams,
        kcal: Math.round(localMatch.kcalPer100g * factor),
        protein: Number((localMatch.proteinPer100g * factor).toFixed(1)),
        carbs: Number((localMatch.carbsPer100g * factor).toFixed(1)),
        fat: Number((localMatch.fatPer100g * factor).toFixed(1)),
        source: 'Lokale DB',
      });
      continue;
    }

    // Fallback to Open Food Facts API
    try {
      const offResults = await searchOffFn(parsed.foodQuery, 3);
      const top = offResults?.[0];
      if (top) {
        const factor = parsed.estimatedGrams / 100;
        items.push({
          id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: top.brand ? `${top.name} (${top.brand})` : top.name,
          amountLabel: parsed.amountLabel,
          grams: parsed.estimatedGrams,
          kcal: Math.round(top.kcalPer100g * factor),
          protein: Number((top.proteinPer100g * factor).toFixed(1)),
          carbs: Number((top.carbsPer100g * factor).toFixed(1)),
          fat: Number((top.fatPer100g * factor).toFixed(1)),
          source: 'Open Food Facts',
        });
        continue;
      }
    } catch {
      // Network error -> fall through to manual editable placeholder
    }

    items.push({
      id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: parsed.foodQuery,
      amountLabel: parsed.amountLabel,
      grams: parsed.estimatedGrams,
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      source: 'Bitte prüfen',
    });
  }

  return {
    mealSlot,
    engine: 'Lokal + Open Food Facts',
    items,
  };
};

/**
 * Gemini Structured JSON Meal Parser (BYOK, default: gemini-3.5-flash)
 */
export const parseVoiceMealWithGemini = async ({
  transcript,
  apiKey,
  customFoods = [],
  recipes = [],
  defaultMealSlot = 'Mittagessen',
}) => {
  const key = (apiKey || '').trim();
  if (!key) {
    throw new Error('Kein Gemini API-Key konfiguriert.');
  }

  const foodContext = customFoods
    .slice(0, 25)
    .map(
      (f) =>
        `${f.name}: ${f.kcalPer100g} kcal, P ${f.proteinPer100g}g, KH ${f.carbsPer100g}g, F ${f.fatPer100g}g pro 100g`
    )
    .join('\n');

  const recipeContext = recipes
    .slice(0, 10)
    .map(
      (r) =>
        `${r.name} (${r.servings} Portionen gesamt): ${Math.round(r.totalKcal / r.servings)} kcal, P ${(r.totalProtein / r.servings).toFixed(1)}g, KH ${(r.totalCarbs / r.servings).toFixed(1)}g, F ${(r.totalFat / r.servings).toFixed(1)}g pro Portion`
    )
    .join('\n');

  const prompt = `Du bist ein präziser Ernährungs-Parser für eine Fitness-Tracking-App (Lean Body Architect).
Zerlege die folgende gesprochene Mahlzeit auf Deutsch in einzelne Lebensmittel mit realistischen, wissenschaftlich fundierten Nährwerten (kcal, Protein, Kohlenhydrate, Fett).

Erlaubte mealSlot Werte: "Frühstück", "Mittagessen", "Pre-Workout", "Post-Workout", "Abendessen", "Snack".
Wenn keine Mahlzeit genannt wird, nutze "${defaultMealSlot}".

Bekannte lokale Lebensmittel des Nutzers (bevorzugt nutzen, falls passend):
${foodContext}

Bekannte Rezepte des Nutzers:
${recipeContext}

Gesprochener Text:
"${transcript}"

Antworte AUSSCHLIESSLICH mit gültigem JSON exakt in diesem Schema:
{
  "mealSlot": "Frühstück",
  "items": [
    {
      "name": "Magerquark (0,2%)",
      "amountLabel": "250g",
      "grams": 250,
      "kcal": 168,
      "protein": 30.0,
      "carbs": 10.3,
      "fat": 0.5
    }
  ]
}`;

  const { res, model: activeModel } = await requestGeminiGenerate(key, loadGeminiModel(), {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API Fehler (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const parsed = JSON.parse(rawText);

  const items = Array.isArray(parsed.items)
    ? parsed.items.map((item) => ({
        id: `voice_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: String(item.name || 'Lebensmittel').trim(),
        amountLabel: String(item.amountLabel || (item.grams ? `${item.grams}g` : '1 Portion')),
        grams: Number(item.grams) || null,
        kcal: Math.round(Number(item.kcal) || 0),
        protein: Number((Number(item.protein) || 0).toFixed(1)),
        carbs: Number((Number(item.carbs) || 0).toFixed(1)),
        fat: Number((Number(item.fat) || 0).toFixed(1)),
        source: activeModel,
      }))
    : [];

  return {
    mealSlot: parsed.mealSlot || detectMealSlot(transcript, defaultMealSlot),
    engine: activeModel,
    items,
  };
};

/**
 * Main Hybrid Entry Point: uses Gemini when API key is set, falls back cleanly to Local + OFF
 */
export const parseVoiceMealHybrid = async ({
  transcript,
  customFoods = [],
  recipes = [],
  defaultMealSlot = 'Mittagessen',
  forceLocal = false,
}) => {
  const apiKey = loadGeminiApiKey();
  if (apiKey && !forceLocal) {
    try {
      return await parseVoiceMealWithGemini({
        transcript,
        apiKey,
        customFoods,
        recipes,
        defaultMealSlot,
      });
    } catch (err) {
      const fallback = await parseVoiceMealLocal({
        transcript,
        customFoods,
        defaultMealSlot,
      });
      return {
        ...fallback,
        warning: `Gemini nicht erreichbar (${err.message}) – lokaler Fallback genutzt.`,
      };
    }
  }

  return parseVoiceMealLocal({
    transcript,
    customFoods,
    defaultMealSlot,
  });
};
