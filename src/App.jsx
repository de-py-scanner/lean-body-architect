import { useState, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import FoodLogger from './components/FoodLogger';
import ProgressView from './components/ProgressView';
import FoodLibrary from './components/FoodLibrary';
import ProfileTdee from './components/ProfileTdee';
import Settings from './components/Settings';
import pkg from '../package.json';

function UpdateBanner() {
  const [waitingWorker, setWaitingWorker] = useState(null);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const handleSwUpdate = (event) => {
      const worker = event?.detail?.worker || null;
      if (worker) {
        setWaitingWorker(worker);
      }
    };

    const handleControllerChange = () => {
      if (refreshingRef.current) return;
      refreshingRef.current = true;
      window.location.reload();
    };

    window.addEventListener('lba-sw-update', handleSwUpdate);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    }

    return () => {
      window.removeEventListener('lba-sw-update', handleSwUpdate);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, []);

  if (!waitingWorker) return null;

  const applyUpdate = () => {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <div
      role="status"
      className="bg-blue-700 text-white px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 text-sm shadow-md"
    >
      <span className="font-medium">🚀 Neue Version verfügbar</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="px-3 py-1 rounded-md bg-white text-blue-700 font-bold text-xs hover:bg-blue-50 transition"
      >
        Jetzt neu laden
      </button>
    </div>
  );
}

function AppContent() {
  const { view } = useApp();

  const renderView = () => {
    switch (view) {
      case 'dashboard':
        return <Dashboard />;
      case 'logger':
        return <FoodLogger />;
      case 'progress':
        return <ProgressView />;
      case 'foods':
        return <FoodLibrary />;
      case 'profile':
        return <ProfileTdee />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-gray-100 dark:bg-gray-900 transition-colors duration-200 flex flex-col">
      <UpdateBanner />
      <Header />
      <main className="flex-1">
        <ErrorBoundary>{renderView()}</ErrorBoundary>
      </main>
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 mt-12 transition-colors duration-200">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-gray-600 dark:text-gray-400">
          <p>Lean Body Architect v{pkg.version} • Powerhouse (Meso-Endomorph) Engine</p>
          <p className="mt-1">Local-First Recomposition &amp; Nutrition Tracker • Open Food Facts + Google Drive Sync</p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AppProvider>
            <AppContent />
          </AppProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
