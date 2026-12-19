import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { loadSyncConfig, performCloudSync } from '../utils/cloudSync';
import { getSomatotype } from '../utils/somatotypes';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'logger', label: '+ Essen loggen' },
  { id: 'progress', label: 'Progress (T / W / J)' },
  { id: 'foods', label: 'Meal Prep Rezepte' },
  { id: 'profile', label: 'TDEE & Seca' },
  { id: 'settings', label: 'Settings & Sync' },
];

const Header = () => {
  const { view, setView, selectedDate, setSelectedDate, biometrics, refreshData } = useApp();
  const { isDarkMode, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);

  const somatotype = getSomatotype(biometrics.somatotypeId);

  const handleQuickSync = async () => {
    const config = loadSyncConfig();
    if (!config.gdriveWebhookUrl && !config.githubToken && config.provider !== 'local_auto_backup') {
      setView('settings');
      return;
    }
    setIsSyncing(true);
    const res = await performCloudSync();
    setIsSyncing(false);
    if (res.success) {
      refreshData();
      showToast(`✅ Synchronisiert (${res.totalDays} Tage, ${res.mergedDays} neu geladen)`, {
        type: 'success',
      });
    } else {
      showToast(`❌ Sync-Fehler: ${res.error}`, { type: 'error', duration: 6000 });
    }
  };

  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-800 dark:from-blue-900 dark:to-gray-900 text-white shadow-lg transition-colors duration-200">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <img
              src="./icon-192.png"
              alt="Lean Body Architect"
              className="w-11 h-11 rounded-xl shadow-md border border-white/20"
            />
            <div>
              <h1 className="text-2xl font-bold">Lean Body Architect</h1>
              <p className="text-xs text-blue-100">
                Recomposition &amp; Nutrition Engine • {somatotype.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Aktives Datum"
              className="px-2.5 py-1.5 rounded-md text-sm font-medium bg-white/15 text-white border border-white/25 focus:outline-none focus:ring-2 focus:ring-white/50 [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={handleQuickSync}
              disabled={isSyncing}
              title="Mit Google Drive synchronisieren"
              className="px-3 py-1.5 rounded-md text-sm font-semibold bg-white/15 hover:bg-white/25 text-white transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>{isSyncing ? '🔄' : '☁️'}</span>
              <span>{isSyncing ? 'Sync...' : 'Sync'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title="Dark/Light Mode umschalten"
              className="px-3 py-1.5 rounded-md text-sm font-semibold bg-white/15 hover:bg-white/25 text-white transition"
            >
              {isDarkMode ? '☀️ Light' : '🌙 Dark'}
            </button>
          </div>
        </div>

        <nav className="mt-4 flex flex-wrap gap-1.5 md:gap-2 border-t border-blue-500/60 pt-3">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`px-3 py-1.5 text-sm md:px-4 md:py-2 md:text-base rounded-md font-medium transition-all ${
                view === item.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-white hover:bg-white/20'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
};

export default Header;
