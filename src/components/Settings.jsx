import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import {
  loadSyncConfig,
  saveSyncConfig,
  performCloudSync,
  buildMagicSyncUrl,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from '../utils/cloudSync';
import {
  exportDataAsJson,
  exportLogsAsCsv,
  importDataFromJson,
} from '../utils/storage';
import {
  loadGeminiApiKey,
  saveGeminiApiKey,
  loadGeminiModel,
  saveGeminiModel,
  testGeminiApiKey,
} from '../utils/voiceMealParser';

const Settings = () => {
  const { refreshData } = useApp();
  const { isDarkMode, toggleTheme } = useTheme();
  const [config, setConfig] = useState(() => loadSyncConfig());
  const [geminiKey, setGeminiKey] = useState(() => loadGeminiApiKey());
  const [geminiModel, setGeminiModel] = useState(() => loadGeminiModel());
  const [geminiSavedMsg, setGeminiSavedMsg] = useState('');
  const [testingGemini, setTestingGemini] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const updateConfig = (updates) => {
    const next = saveSyncConfig(updates);
    setConfig(next);
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setStatusMsg('');
    const res = await performCloudSync();
    setSyncing(false);
    setConfig(loadSyncConfig());
    if (res.success) {
      refreshData();
      setStatusMsg(`✅ Erfolgreich synchronisiert via ${res.provider} (${res.totalDays} Tage).`);
    } else {
      setStatusMsg(`❌ ${res.error}`);
    }
  };

  const handleJsonImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importDataFromJson(reader.result);
        refreshData();
        setStatusMsg('✅ JSON-Backup erfolgreich importiert.');
      } catch (err) {
        setStatusMsg(`❌ Import-Fehler: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const magicUrl = buildMagicSyncUrl();

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Cloud Sync (Google Drive / Sheets) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          ☁️ Google Drive &amp; Cloud Sync (Local-First)
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Identisches 2-Wege-Sync-System wie im Dog Crap Workout Tracker. Das fertige Apps Script liegt in <code>google-drive-sync.gs</code>.
        </p>

        <div className="p-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
          <div className="font-bold">🔒 Datenschutz &amp; Nutzung mit mehreren Personen (Local-First / BYOK)</div>
          <ul className="list-disc list-inside space-y-0.5">
            <li><strong>Ohne eigene Apps-Script-URL:</strong> Alle Eingaben bleiben zu 100 % lokal in deinem eigenen Browser (<code>localStorage</code>) – es werden keinerlei Daten ins Internet oder auf fremde Konten übertragen.</li>
            <li><strong>App mit Freunden teilen:</strong> Jeder Browser speichert komplett getrennt. Freunde können sofort lokal tracken oder sich für Cloud-Sync einfach ihre eigene Google-Apps-Script-URL (und ihren eigenen Gemini-Key) hinterlegen.</li>
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">Sync-Provider</label>
            <select
              value={config.provider}
              onChange={(e) => updateConfig({ provider: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
            >
              <option value="gdrive_webhook">Google Drive / Sheets (Apps Script Webhook)</option>
              <option value="github_gist">GitHub Gist</option>
              <option value="local_auto_backup">Lokales Geräte-Backup / Share</option>
            </select>
          </div>

          {config.provider === 'gdrive_webhook' && (
            <>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Google Apps Script Web-App-URL
                </label>
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={config.gdriveWebhookUrl}
                  onChange={(e) => updateConfig({ gdriveWebhookUrl: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Google Apps Script Secret (optional)
                </label>
                <input
                  type="password"
                  placeholder="Nur nötig, wenn SYNC_SECRET im Apps Script gesetzt ist"
                  value={config.gdriveSecret || ''}
                  onChange={(e) => updateConfig({ gdriveSecret: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                />
              </div>
            </>
          )}

          {config.provider === 'github_gist' && (
            <>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  GitHub Personal Access Token (gist)
                </label>
                <input
                  type="password"
                  value={config.githubToken}
                  onChange={(e) => updateConfig({ githubToken: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Gist ID (optional – wird automatisch erstellt)
                </label>
                <input
                  type="text"
                  value={config.githubGistId}
                  onChange={(e) => updateConfig({ githubGistId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={syncing}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {syncing ? '🔄 Synchronisiere...' : '☁️ Jetzt synchronisieren'}
          </button>
          {config.lastSyncStatus && (
            <span className="text-xs text-gray-600 dark:text-gray-300">{config.lastSyncStatus}</span>
          )}
        </div>

        {magicUrl && (
          <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-xs space-y-1.5">
            <div className="font-semibold text-gray-700 dark:text-gray-200">
              Smartphone Magic Sync Link (1-Klick-Kopplung):
            </div>
            <code className="break-all text-blue-600 dark:text-blue-400 block">{magicUrl}</code>
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              💡 Hinweis: Der Chrome-Browser und die installierte PWA (Startbildschirm) können getrennte <code>localStorage</code>-Speicher nutzen. Öffne den Magic Sync Link daher direkt in der jeweiligen App/dem gewünschten Browser.
            </p>
          </div>
        )}

        {statusMsg && (
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-sm font-medium text-blue-900 dark:text-blue-200">
            {statusMsg}
          </div>
        )}

        {/* Copyable Google Apps Script Setup for Friends */}
        <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-gray-800 dark:text-gray-200">
              🛠️ Eigenes Google Apps Script einrichten (für dich &amp; Freunde)
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
                    setCopiedScript(true);
                    setTimeout(() => setCopiedScript(false), 2500);
                  } catch {
                    setShowScriptCode(true);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
              >
                {copiedScript ? '✅ Code kopiert!' : '📋 Apps-Script-Code kopieren'}
              </button>
              <button
                type="button"
                onClick={() => setShowScriptCode((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold hover:bg-gray-300 dark:hover:bg-gray-600"
              >
                {showScriptCode ? 'Code ausblenden' : 'Code anzeigen'}
              </button>
            </div>
          </div>
          <ol className="text-xs text-gray-600 dark:text-gray-300 list-decimal list-inside space-y-0.5">
            <li>Neues Google Sheet öffnen → <strong>Erweiterungen → Apps Script</strong>.</li>
            <li>Vorhandenen Code löschen, kopierten Code einfügen &amp; speichern (<code>Strg+S</code>).</li>
            <li>Oben Funktion <code>testDoPost</code> wählen → <strong>Ausführen</strong> &amp; Google-Drive-Berechtigung zulassen.</li>
            <li><strong>Bereitstellen → Neue Bereitstellung → Web-App</strong> (<em>Ausführen als: Ich</em>, <em>Zugriff: Jeder</em>) → erzeugte <code>/exec</code>-URL oben eintragen.</li>
          </ol>
          {showScriptCode && (
            <pre className="p-3 rounded-lg bg-gray-900 text-gray-100 text-[11px] overflow-x-auto max-h-72 select-all">
              <code>{GOOGLE_APPS_SCRIPT_TEMPLATE}</code>
            </pre>
          )}
        </div>
      </div>

      {/* Gemini KI Voice-Parser (BYOK, lokal im Browser) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              🎤 Voice-to-Macros KI (Gemini API)
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Optionaler Gemini API-Key für freie Spracheingabe via <code>{geminiModel}</code>. Wird <strong>ausschließlich lokal</strong> im Browser gespeichert (nie im Git-Repo oder Backup).
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              geminiKey
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
            }`}
          >
            {geminiKey ? '✨ Gemini-KI aktiv' : '⚡ Modus: Lokal + Open Food Facts'}
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-blue-50/70 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-blue-900 dark:text-blue-200">
              Schnell-Einrichtung (BYOK – kostenloser Free-Tier für dich &amp; Freunde):
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5"
            >
              <span>🔑</span>
              <span>Mit Google AI Studio verbinden (Key erstellen)</span>
            </a>
          </div>
          <ol className="text-xs text-blue-800 dark:text-blue-300 list-decimal list-inside space-y-0.5">
            <li>Oben klicken &amp; mit deinem Google-Konto anmelden.</li>
            <li>Auf <strong>„Create API Key“</strong> klicken und den Key (beginnt mit <code>AIza...</code>) kopieren.</li>
            <li>Unten einfügen, speichern und auf <strong>„Verbindung testen“</strong> klicken.</li>
          </ol>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="password"
            placeholder="AIza... (kostenloser Key aus aistudio.google.com)"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <input
            type="text"
            placeholder="Modell (z. B. gemini-3.5-flash)"
            value={geminiModel}
            onChange={(e) => setGeminiModel(e.target.value)}
            className="w-48 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              saveGeminiApiKey(geminiKey);
              const savedModel = saveGeminiModel(geminiModel);
              setGeminiModel(savedModel);
              setGeminiSavedMsg(
                geminiKey.trim()
                  ? `✅ Gemini API-Key & Modell (${savedModel}) lokal gespeichert.`
                  : 'ℹ️ Gemini API-Key entfernt – lokaler Parser + Open Food Facts aktiv.'
              );
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            Key speichern
          </button>
          <button
            type="button"
            disabled={testingGemini || !geminiKey.trim()}
            onClick={async () => {
              saveGeminiApiKey(geminiKey);
              const savedModel = saveGeminiModel(geminiModel);
              setTestingGemini(true);
              setGeminiSavedMsg(`⏳ Teste Verbindung zu ${savedModel}...`);
              const res = await testGeminiApiKey(geminiKey, savedModel);
              if (res.model) setGeminiModel(res.model);
              setTestingGemini(false);
              setGeminiSavedMsg(res.ok ? res.message : `❌ ${res.message}`);
            }}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {testingGemini ? '⏳ Teste...' : '🧪 Verbindung testen'}
          </button>
          {geminiKey && (
            <button
              type="button"
              onClick={() => {
                setGeminiKey('');
                saveGeminiApiKey('');
                setGeminiSavedMsg('ℹ️ Key lokal gelöscht.');
              }}
              className="px-3 py-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-900/30 dark:text-red-300 text-sm font-semibold"
            >
              Löschen
            </button>
          )}
        </div>
        {geminiSavedMsg && (
          <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
            {geminiSavedMsg}
          </div>
        )}
      </div>

      {/* Backup & Appearance */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Backup &amp; Darstellung</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportDataAsJson}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            ⬇️ JSON-Backup exportieren
          </button>
          <button
            type="button"
            onClick={exportLogsAsCsv}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            📊 Logs als CSV exportieren
          </button>
          <label className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold cursor-pointer hover:bg-gray-300 dark:hover:bg-gray-600">
            ⬆️ JSON-Backup importieren
            <input type="file" accept=".json" onChange={handleJsonImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-semibold"
          >
            {isDarkMode ? '☀️ Auf Light Mode wechseln' : '🌙 Auf Dark Mode wechseln'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
