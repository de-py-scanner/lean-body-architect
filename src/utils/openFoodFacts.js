/**
 * Open Food Facts API Client with Local Cache
 * Supports live text search & barcode lookup, normalized to per-100g macros.
 */

const OFF_CACHE_KEY = 'lba_off_search_cache_v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const loadCache = () => {
  try {
    return JSON.parse(localStorage.getItem(OFF_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
};

const saveCache = (cache) => {
  try {
    // Keep cache compact (max 40 queries)
    const entries = Object.entries(cache);
    const trimmed = entries.length > 40 ? Object.fromEntries(entries.slice(-40)) : cache;
    localStorage.setItem(OFF_CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
};

export const normalizeOffProduct = (product) => {
  if (!product) return null;
  const nutriments = product.nutriments || {};
  const kcal =
    Number(nutriments['energy-kcal_100g']) ||
    (nutriments.energy_100g ? Math.round(Number(nutriments.energy_100g) / 4.184) : 0);

  const name = (product.product_name_de || product.product_name || '').trim();
  if (!name) return null;

  return {
    id: `off_${product.code || Math.random().toString(36).slice(2)}`,
    barcode: product.code || '',
    name,
    brand: (product.brands || '').split(',')[0].trim(),
    kcalPer100g: Math.round(kcal || 0),
    proteinPer100g: Number((Number(nutriments.proteins_100g) || 0).toFixed(1)),
    carbsPer100g: Number((Number(nutriments.carbohydrates_100g) || 0).toFixed(1)),
    fatPer100g: Number((Number(nutriments.fat_100g) || 0).toFixed(1)),
    fiberPer100g: Number((Number(nutriments.fiber_100g) || 0).toFixed(1)),
    servingSize: product.serving_size || '100g',
    source: 'open_food_facts',
  };
};

export const searchOpenFoodFacts = async (query, pageSize = 12) => {
  const trimmed = (query || '').trim();
  if (!trimmed) return [];

  const cacheKey = `q:${trimmed.toLowerCase()}:${pageSize}`;
  const cache = loadCache();
  if (cache[cacheKey] && Date.now() - cache[cacheKey].ts < CACHE_TTL_MS) {
    return cache[cacheKey].results;
  }

  // If pure digits (8-14 chars), do direct barcode lookup
  if (/^\d{8,14}$/.test(trimmed)) {
    const byCode = await lookupBarcodeOpenFoodFacts(trimmed);
    return byCode ? [byCode] : [];
  }

  const params = new URLSearchParams({
    search_terms: trimmed,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: String(pageSize),
    fields: 'code,product_name,product_name_de,brands,nutriments,serving_size',
  });

  const url = `https://de.openfoodfacts.org/cgi/search.pl?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open Food Facts Fehler (${res.status})`);
  }

  const data = await res.json();
  const results = (data.products || [])
    .map(normalizeOffProduct)
    .filter((item) => item && item.kcalPer100g >= 0);

  cache[cacheKey] = { ts: Date.now(), results };
  saveCache(cache);
  return results;
};

export const lookupBarcodeOpenFoodFacts = async (barcode) => {
  const clean = String(barcode || '').trim();
  if (!clean) return null;

  const cacheKey = `b:${clean}`;
  const cache = loadCache();
  if (cache[cacheKey] && Date.now() - cache[cacheKey].ts < CACHE_TTL_MS) {
    return cache[cacheKey].result;
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json?fields=code,product_name,product_name_de,brands,nutriments,serving_size`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;

  const result = normalizeOffProduct(data.product);
  cache[cacheKey] = { ts: Date.now(), result };
  saveCache(cache);
  return result;
};
