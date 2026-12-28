import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ColorThemeProvider } from './context/ColorThemeContext';
import { DisplayModeProvider } from './context/DisplayModeContext';
import { GarageProvider, useGarage } from './context/GarageContext';
import { SyncProvider } from './context/SyncContext';
import AppShell from './components/layout/AppShell';
import Dashboard from './pages/Dashboard';
import MaintenancePage from './pages/Maintenance';
import FuelPage from './pages/Fuel';
import SettingsPage from './pages/Settings';
import Onboarding from './pages/Onboarding';

const ReportsPage = lazy(() => import('./pages/Reports'));

const ONBOARDING_KEY = 'mototrack-onboarding-seen';
const RESET_EVENT = 'mototrack:reset-onboarding';

function AppRoutes() {
  const { vehicle, allVehicles } = useGarage();
  const navigate = useNavigate();
  const [onboardingDone, setOnboardingDone] = useState(() => {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleOnboardingDone = () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // noop
    }
    setOnboardingDone(true);
    navigate('/', { replace: true });
  };

  useEffect(() => {
    const handler = () => setOnboardingDone(false);
    window.addEventListener(RESET_EVENT, handler);
    return () => window.removeEventListener(RESET_EVENT, handler);
  }, []);

  if (vehicle === undefined) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#070605]">
        <div className="w-8 h-8 rounded-full border-2 border-s2k-amber/30 border-t-s2k-amber animate-spin" />
      </div>
    );
  }

  if (allVehicles.length === 0 && !onboardingDone) {
    return <Onboarding onDone={handleOnboardingDone} />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/maintenance" element={<MaintenancePage />} />
        <Route path="/fuel" element={<FuelPage />} />
        <Route
          path="/reports"
          element={
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full border-2 border-ios-blue/30 border-t-ios-blue animate-spin" />
                </div>
              }
            >
              <ReportsPage />
            </Suspense>
          }
        />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <DisplayModeProvider>
      <ThemeProvider>
        <ColorThemeProvider>
          <GarageProvider>
            <SyncProvider>
              <HashRouter>
                <AppRoutes />
              </HashRouter>
            </SyncProvider>
          </GarageProvider>
        </ColorThemeProvider>
      </ThemeProvider>
    </DisplayModeProvider>
  );
}
