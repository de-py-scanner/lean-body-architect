import { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { searchOpenFoodFacts } from '../utils/openFoodFacts';
import { calculateRecipePortion } from '../utils/coachingEngine';
import { fmtDe } from '../utils/formatters';
import {
  parseVoiceMealHybrid,
  loadGeminiApiKey,
  loadGeminiModel,
} from '../utils/voiceMealParser';
import NumericInput from './NumericInput';

const MEAL_SLOTS = ['Frühstück', 'Mittagessen', 'Pre-Workout', 'Post-Workout', 'Abendessen', 'Snack'];

const FoodLogger = () => {
  const {
    selectedDate,
    customFoods,
    recipes,
    addMealEntry,
    saveCustomFood,
    setView,
    loggerInitialTab,
  } = useApp();

  const { showToast } = useToast();
  const [tab, setTab] = useState(loggerInitialTab || 'voice'); // 'voice' | 'off' | 'local' | 'recipes' | 'manual'
  const [mealSlot, setMealSlot] = useState('Frühstück');
  const [offQuery, setOffQuery] = useState('');
  const [localQuery, setLocalQuery] = useState('');
  const [grams, setGrams] = useState(100);
  const [offResults, setOffResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Voice-to-Macros state
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [voiceEngineLabel, setVoiceEngineLabel] = useState('');
  const [voiceWarning, setVoiceWarning] = useState('');
  const [voiceItems, setVoiceItems] = useState([]);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const analyzeOnStopRef = useRef(false);

  const [hasGeminiKey] = useState(() => Boolean(loadGeminiApiKey()));
  const [activeGeminiModel] = useState(() => loadGeminiModel());
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Manual quick entry
  const [manual, setManual] = useState({
    name: '',
    amountLabel: '1 Portion',
    kcal: '',
    protein: '',
    carbs: '',
    fat: '',
  });

  const [servingsMap, setServingsMap] = useState({});

  const flashFeedback = (msg) => {
    showToast(msg, { type: 'success' });
  };

  const analyzeTranscript = async (textToParse) => {
    const clean = String(textToParse || '').trim();
    if (!clean) return;
    setVoiceParsing(true);
    setVoiceWarning('');
    setError('');
    try {
      const result = await parseVoiceMealHybrid({
        transcript: clean,
        customFoods,
        recipes,
        defaultMealSlot: mealSlot,
      });
      if (result.mealSlot && MEAL_SLOTS.includes(result.mealSlot)) {
        setMealSlot(result.mealSlot);
      }
      setVoiceEngineLabel(result.engine || '');
      setVoiceWarning(result.warning || '');
      setVoiceItems(result.items || []);
      if (!result.items || result.items.length === 0) {
        setVoiceWarning('Keine Lebensmittel erkannt. Probiere z. B.: "Frühstück: 250g Magerquark, 80g Haferflocken und 1 Banane".');
      }
    } catch (err) {
      setError(err.message || 'Fehler bei der Sprach-Analyse.');
    } finally {
      setVoiceParsing(false);
    }
  };

  const toggleListening = () => {
    if (!speechSupported) {
      setError('Dein Browser unterstützt keine Web Speech API. Du kannst den Text unten auch direkt eintippen und analysieren.');
      return;
    }

    if (isListening) {
      analyzeOnStopRef.current = true;
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'de-DE';
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalTranscript = '';
    transcriptRef.current = '';
    analyzeOnStopRef.current = false;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += `${piece} `;
        } else {
          interim += piece;
        }
      }
      const combined = `${finalTranscript}${interim}`.trim();
      transcriptRef.current = combined;
      setTranscript(combined);
    };

    recognition.onerror = (event) => {
      analyzeOnStopRef.current = false;
      setIsListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(`Mikrofon-Fehler: ${event.error}. Bitte Mikrofon-Berechtigung in Chrome erlauben.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (analyzeOnStopRef.current) {
        analyzeOnStopRef.current = false;
        const latest = transcriptRef.current.trim();
        if (latest) {
          analyzeTranscript(latest);
        }
      }
    };

    recognitionRef.current = recognition;
    setError('');
    setVoiceWarning('');
    setTranscript('');
    setIsListening(true);
    recognition.start();
  };

  const updateVoiceItem = (id, field, value) => {
    setVoiceItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]:
                field === 'name' || field === 'amountLabel'
                  ? value
                  : Number(value) || 0,
            }
          : item
      )
    );
  };

  const removeVoiceItem = (id) => {
    setVoiceItems((prev) => prev.filter((item) => item.id !== id));
  };

  const commitAllVoiceItems = () => {
    if (voiceItems.length === 0) return;
    voiceItems.forEach((item) => {
      addMealEntry(selectedDate, {
        mealSlot,
        name: item.name,
        amountLabel: item.amountLabel,
        grams: item.grams,
        kcal: item.kcal,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
      });
    });
    const count = voiceItems.length;
    setVoiceItems([]);
    transcriptRef.current = '';
    setTranscript('');
    flashFeedback(`✅ ${count} Lebensmittel für "${mealSlot}" (${selectedDate}) geloggt!`);
  };

  const voiceTotals = voiceItems.reduce(
    (acc, item) => ({
      kcal: Math.round(acc.kcal + (Number(item.kcal) || 0)),
      protein: Number((acc.protein + (Number(item.protein) || 0)).toFixed(1)),
      carbs: Number((acc.carbs + (Number(item.carbs) || 0)).toFixed(1)),
      fat: Number((acc.fat + (Number(item.fat) || 0)).toFixed(1)),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const handleOffSearch = async (e) => {
    e.preventDefault();
    if (!offQuery.trim()) return;
    setLoading(true);
    setError('');
    try {
      const results = await searchOpenFoodFacts(offQuery);
      setOffResults(results);
      if (results.length === 0) {
        setError('Keine Treffer bei Open Food Facts gefunden. Probiere einen anderen Begriff oder Barcode.');
      }
    } catch (err) {
      setError(err.message || 'Fehler bei der Open Food Facts Abfrage.');
    } finally {
      setLoading(false);
    }
  };

  const logFoodPer100g = (food) => {
    const g = Math.max(1, Number(grams) || 100);
    const factor = g / 100;
    addMealEntry(selectedDate, {
      mealSlot,
      name: food.brand ? `${food.name} (${food.brand})` : food.name,
      amountLabel: `${g}g`,
      grams: g,
      kcal: Math.round(food.kcalPer100g * factor),
      protein: Number((food.proteinPer100g * factor).toFixed(1)),
      carbs: Number((food.carbsPer100g * factor).toFixed(1)),
      fat: Number((food.fatPer100g * factor).toFixed(1)),
    });
    flashFeedback(`✅ ${food.name} (${g}g) für ${selectedDate} geloggt.`);
  };

  const logRecipe = (recipe) => {
    const eaten = Number(servingsMap[recipe.id]) || 1;
    const portion = calculateRecipePortion(recipe, eaten);
    addMealEntry(selectedDate, {
      mealSlot,
      name: recipe.name,
      amountLabel: `${portion.servingsEaten} / ${portion.totalServings} Portion(en)`,
      kcal: portion.kcal,
      protein: portion.protein,
      carbs: portion.carbs,
      fat: portion.fat,
    });
    flashFeedback(`✅ ${recipe.name} (${portion.servingsEaten}/${portion.totalServings}) geloggt.`);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manual.name.trim()) return;
    addMealEntry(selectedDate, {
      mealSlot,
      name: manual.name.trim(),
      amountLabel: manual.amountLabel || '1 Portion',
      kcal: Number(manual.kcal) || 0,
      protein: Number(manual.protein) || 0,
      carbs: Number(manual.carbs) || 0,
      fat: Number(manual.fat) || 0,
    });
    flashFeedback(`✅ ${manual.name.trim()} geloggt.`);
    setManual({ name: '', amountLabel: '1 Portion', kcal: '', protein: '', carbs: '', fat: '' });
  };

  const filteredLocal = customFoods.filter((f) =>
    `${f.name} ${f.brand || ''}`.toLowerCase().includes(localQuery.toLowerCase())
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Lebensmittel loggen ({selectedDate})
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Voice-to-Macros, Open Food Facts API, lokale Favoriten oder Meal-Prep-Portionen
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={mealSlot}
              onChange={(e) => setMealSlot(e.target.value)}
              className="px-3 py-2 rounded-lg text-sm font-medium bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            >
              {MEAL_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            {tab !== 'voice' && tab !== 'manual' && tab !== 'recipes' && (
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Menge (g):</label>
                <NumericInput
                  allowDecimal={false}
                  min={1}
                  max={5000}
                  fallbackValue={100}
                  ariaLabel="Menge in Gramm"
                  value={grams}
                  onChange={(val) => setGrams(val)}
                  className="w-20 px-2.5 py-2 rounded-lg text-sm font-semibold bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="px-3 py-2 rounded-lg text-sm font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              Zum Dashboard
            </button>
          </div>
        </div>

        {/* Source Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-3 mb-4">
          {[
            { id: 'voice', label: '🎤 Voice-Eingabe' },
            { id: 'off', label: '🌐 Open Food Facts' },
            { id: 'local', label: `⭐ Lokale DB (${customFoods.length})` },
            { id: 'recipes', label: `🍲 Meal-Prep (${recipes.length})` },
            { id: 'manual', label: '✏️ Schnelleingabe' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 0: Voice-to-Macros */}
        {tab === 'voice' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white">
                    Mahlzeit einsprechen → automatische Makro-Tabelle
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Beispiel: <em>„Frühstück: 250 Gramm Magerquark, 80 Gramm Haferflocken und 1 Banane“</em>
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    hasGeminiKey
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                      : 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                  }`}
                >
                  {hasGeminiKey ? `✨ ${activeGeminiModel} aktiv` : '⚡ Lokal + Open Food Facts'}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 items-center">
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`px-5 py-3 rounded-xl text-base font-bold text-white shadow-md transition flex items-center gap-2 ${
                    isListening
                      ? 'bg-red-600 hover:bg-red-700 animate-pulse'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <span>{isListening ? '⏹️' : '🎤'}</span>
                  <span>{isListening ? 'Aufnahme stoppen & analysieren' : 'Aufnahme starten (Deutsch)'}</span>
                </button>

                <button
                  type="button"
                  disabled={voiceParsing || !transcript.trim()}
                  onClick={() => analyzeTranscript(transcript)}
                  className="px-4 py-3 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                >
                  {voiceParsing ? '⏳ Analysiere...' : '⚡ Text analysieren'}
                </button>
              </div>

              <textarea
                rows="3"
                value={transcript}
                onChange={(e) => {
                  transcriptRef.current = e.target.value;
                  setTranscript(e.target.value);
                }}
                placeholder="Hier erscheint dein gesprochener Text (oder direkt eintippen, z. B. 'Frühstück: 3 Eier, 250g Magerquark und 30g Whey')..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
              />

              {error && (
                <div className="p-3 rounded-lg bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 text-sm">
                  {error}
                </div>
              )}

              {voiceWarning && (
                <div className="p-3 rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200 text-xs font-semibold">
                  ⚠️ {voiceWarning}
                </div>
              )}
            </div>

            {/* Tabular Macro Breakdown Preview */}
            {voiceItems.length > 0 && (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="p-3.5 bg-gray-50 dark:bg-gray-700/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-gray-900 dark:text-white">
                    Erkannte Lebensmittel für <span className="text-blue-600 dark:text-blue-400">{mealSlot}</span>{' '}
                    {voiceEngineLabel && (
                      <span className="text-xs font-normal text-gray-500 dark:text-gray-300">
                        ({voiceEngineLabel})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={commitAllVoiceItems}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                  >
                    ✅ Alle {voiceItems.length} in {mealSlot} loggen
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-gray-100 dark:bg-gray-800 text-xs uppercase text-gray-600 dark:text-gray-300">
                      <tr>
                        <th className="px-3 py-2.5">Lebensmittel</th>
                        <th className="px-3 py-2.5">Menge</th>
                        <th className="px-3 py-2.5 text-right">kcal</th>
                        <th className="px-3 py-2.5 text-right">Protein (g)</th>
                        <th className="px-3 py-2.5 text-right">KH (g)</th>
                        <th className="px-3 py-2.5 text-right">Fett (g)</th>
                        <th className="px-3 py-2.5">Quelle</th>
                        <th className="px-3 py-2.5 text-right">×</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
                      {voiceItems.map((item) => (
                        <tr key={item.id}>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateVoiceItem(item.id, 'name', e.target.value)}
                              className="w-full min-w-[150px] px-2 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              value={item.amountLabel}
                              onChange={(e) => updateVoiceItem(item.id, 'amountLabel', e.target.value)}
                              className="w-28 px-2 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-xs"
                            />
                          </td>
                          <td className="px-2 py-2 text-right">
                            <NumericInput
                              allowDecimal={false}
                              min={0}
                              max={10000}
                              fallbackValue={0}
                              ariaLabel={`Kalorien ${item.name}`}
                              value={item.kcal}
                              onChange={(val) => updateVoiceItem(item.id, 'kcal', val)}
                              className="w-16 px-1.5 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-right font-semibold"
                            />
                          </td>
                          <td className="px-2 py-2 text-right">
                            <NumericInput
                              min={0}
                              max={1000}
                              fallbackValue={0}
                              ariaLabel={`Protein ${item.name}`}
                              value={item.protein}
                              onChange={(val) => updateVoiceItem(item.id, 'protein', val)}
                              className="w-16 px-1.5 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-right text-emerald-600 dark:text-emerald-400 font-semibold"
                            />
                          </td>
                          <td className="px-2 py-2 text-right">
                            <NumericInput
                              min={0}
                              max={1500}
                              fallbackValue={0}
                              ariaLabel={`Kohlenhydrate ${item.name}`}
                              value={item.carbs}
                              onChange={(val) => updateVoiceItem(item.id, 'carbs', val)}
                              className="w-16 px-1.5 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-right"
                            />
                          </td>
                          <td className="px-2 py-2 text-right">
                            <NumericInput
                              min={0}
                              max={1000}
                              fallbackValue={0}
                              ariaLabel={`Fett ${item.name}`}
                              value={item.fat}
                              onChange={(val) => updateVoiceItem(item.id, 'fat', val)}
                              className="w-16 px-1.5 py-1 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-right"
                            />
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                            {item.source}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeVoiceItem(item.id)}
                              className="text-red-500 hover:text-red-700 font-bold"
                              title="Zeile entfernen"
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-100 dark:bg-gray-900/70 font-bold text-gray-900 dark:text-white">
                      <tr>
                        <td colSpan="2" className="px-3 py-2.5">
                          Summe ({mealSlot})
                        </td>
                        <td className="px-3 py-2.5 text-right">{fmtDe(voiceTotals.kcal)} kcal</td>
                        <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                          {fmtDe(voiceTotals.protein)}g
                        </td>
                        <td className="px-3 py-2.5 text-right">{fmtDe(voiceTotals.carbs)}g</td>
                        <td className="px-3 py-2.5 text-right">{fmtDe(voiceTotals.fat)}g</td>
                        <td colSpan="2" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Open Food Facts */}
        {tab === 'off' && (
          <div className="space-y-4">
            <form onSubmit={handleOffSearch} className="flex gap-2">
              <input
                type="text"
                value={offQuery}
                onChange={(e) => setOffQuery(e.target.value)}
                placeholder="Produktname oder Barcode (z. B. Magerquark, Haferflocken, 4008400404127)..."
                className="flex-1 px-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
              >
                {loading ? 'Suche...' : 'Suchen'}
              </button>
            </form>

            {error && (
              <div className="p-3 rounded-lg bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 text-sm">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {offResults.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{item.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {item.brand || 'Open Food Facts'} {item.barcode ? `• EAN ${item.barcode}` : ''}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                        {fmtDe(item.kcalPer100g)} kcal/100g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                        P: {fmtDe(item.proteinPer100g)}g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                        KH: {fmtDe(item.carbsPer100g)}g
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200">
                        F: {fmtDe(item.fatPer100g)}g
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => logFoodPer100g(item)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                    >
                      + {grams}g loggen
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveCustomFood({ ...item, favorite: true });
                        flashFeedback(`⭐ "${item.name}" in lokale Favoriten gespeichert.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold hover:bg-gray-300 dark:hover:bg-gray-600"
                    >
                      ⭐ Merken
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Local Food Database */}
        {tab === 'local' && (
          <div className="space-y-4">
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Lokale Lebensmittel filtern..."
              className="w-full px-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLocal.map((food) => (
                <div
                  key={food.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">
                      {food.favorite ? '⭐ ' : ''}
                      {food.name}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      100g: <strong>{fmtDe(food.kcalPer100g)} kcal</strong> | P {fmtDe(food.proteinPer100g)}g | KH {fmtDe(food.carbsPer100g)}g | F {fmtDe(food.fatPer100g)}g
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => logFoodPer100g(food)}
                    className="w-full px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                  >
                    + {grams}g loggen ({Math.round((food.kcalPer100g * (Number(grams) || 100)) / 100)} kcal)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Meal-Prep Recipes (Rule 5: Explicit Servings Division) */}
        {tab === 'recipes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map((recipe) => {
              const eaten = Number(servingsMap[recipe.id]) || 1;
              const portion = calculateRecipePortion(recipe, eaten);
              return (
                <div
                  key={recipe.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 space-y-3"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{recipe.name}</div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{recipe.notes}</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-1">
                      Gesamt-Rezept: {recipe.totalKcal} kcal ÷ {recipe.servings} Portionen
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                        Gegessene Portionen:
                      </label>
                      <NumericInput
                        min={0.5}
                        max={recipe.servings}
                        fallbackValue={1}
                        ariaLabel={`Gegessene Portionen ${recipe.name}`}
                        value={eaten}
                        onChange={(val) =>
                          setServingsMap((prev) => ({ ...prev, [recipe.id]: val }))
                        }
                        className="w-16 px-2 py-1 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => logRecipe(recipe)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                    >
                      + Loggen ({fmtDe(portion.kcal)} kcal / {fmtDe(portion.protein)}g P)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 4: Manual Entry */}
        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Lebensmittel / Gericht"
              value={manual.name}
              onChange={(e) => setManual({ ...manual, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <input
              type="text"
              placeholder="Menge (z. B. 1 Teller, 250g)"
              value={manual.amountLabel}
              onChange={(e) => setManual({ ...manual, amountLabel: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <NumericInput
              allowDecimal={false}
              min={0}
              max={10000}
              required
              placeholder="Kalorien (kcal)"
              value={manual.kcal}
              onChange={(val) => setManual({ ...manual, kcal: val })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <NumericInput
              min={0}
              max={1000}
              placeholder="Protein (g)"
              value={manual.protein}
              onChange={(val) => setManual({ ...manual, protein: val })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <NumericInput
              min={0}
              max={1500}
              placeholder="Kohlenhydrate (g)"
              value={manual.carbs}
              onChange={(val) => setManual({ ...manual, carbs: val })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <NumericInput
              min={0}
              max={1000}
              placeholder="Fett (g)"
              value={manual.fat}
              onChange={(val) => setManual({ ...manual, fat: val })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600"
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                + Eintrag speichern
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default FoodLogger;
