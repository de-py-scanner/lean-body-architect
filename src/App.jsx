import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import FoodLogger from './components/FoodLogger';
import ProgressView from './components/ProgressView';
import FoodLibrary from './components/FoodLibrary';
import ProfileTdee from './components/ProfileTdee';
import Settings from './components/Settings';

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
      <Header />
      <main className="flex-1">{renderView()}</main>
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 mt-12 transition-colors duration-200">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-gray-600 dark:text-gray-400">
          <p>Lean Body Architect v1.0.0 • Powerhouse (Meso-Endomorph) Engine</p>
          <p className="mt-1">Local-First Recomposition &amp; Nutrition Tracker • Open Food Facts + Google Drive Sync</p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ThemeProvider>
  );
}

export default App;
