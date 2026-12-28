import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGarage } from '../context/GarageContext';
import type { MaintenanceCategory } from '../models';
import { CATEGORY_LABELS } from '../models';

export interface FuelDeepLinkIntent {
  odometer?: number;
  litres?: number;
  pricePerLitre?: number;
  fullTank?: boolean;
  fromDash: boolean;
}

export interface MaintenanceDeepLinkIntent {
  odometer?: number;
  title?: string;
  category?: MaintenanceCategory;
  fromDash: boolean;
}

function isValidCategory(v: string | null): v is MaintenanceCategory {
  return v != null && v in CATEGORY_LABELS;
}

/**
 * Listens for URL hash deep-links sent by `ep3-s2k-dash` (e.g.
 * `#/fuel?new=1&odometer=314250`) and optional `postMessage` telemetry updates
 * from the parent iframe host.
 */
export function useDashBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const { vehicle, setManualOdometer } = useGarage();

  const [fuelIntent, setFuelIntent] = useState<FuelDeepLinkIntent | null>(null);
  const [maintenanceIntent, setMaintenanceIntent] = useState<MaintenanceDeepLinkIntent | null>(null);

  // Parse URL query params on route change
  useEffect(() => {
    if (!location.search) return;
    const params = new URLSearchParams(location.search);
    const odoParam = params.get('odometer');
    const odoNum = odoParam != null ? Number(odoParam) : NaN;
    const hasValidOdo = Number.isFinite(odoNum) && odoNum > 0 && odoNum < 5_000_000;

    if (hasValidOdo && vehicle && odoNum > vehicle.currentOdometer) {
      void setManualOdometer(odoNum, vehicle.id);
    }

    const isNew = params.get('new') === '1' || params.get('new') === 'true';

    if (location.pathname === '/fuel' && isNew) {
      const litresParam = params.get('litres');
      const priceParam = params.get('price');
      const fullParam = params.get('full');
      setFuelIntent({
        odometer: hasValidOdo ? Math.round(odoNum) : undefined,
        litres: litresParam != null && Number.isFinite(Number(litresParam)) ? Number(litresParam) : undefined,
        pricePerLitre: priceParam != null && Number.isFinite(Number(priceParam)) ? Number(priceParam) : undefined,
        fullTank: fullParam === '0' ? false : fullParam === '1' ? true : undefined,
        fromDash: true,
      });
      // Strip deep-link query params so refresh doesn't re-trigger
      navigate('/fuel', { replace: true });
    } else if (location.pathname === '/maintenance' && isNew) {
      const catParam = params.get('category');
      setMaintenanceIntent({
        odometer: hasValidOdo ? Math.round(odoNum) : undefined,
        title: params.get('title') ?? undefined,
        category: isValidCategory(catParam) ? catParam : undefined,
        fromDash: true,
      });
      navigate('/maintenance', { replace: true });
    }
  }, [location.pathname, location.search, navigate, setManualOdometer, vehicle]);

  // Listen for live OBD odometer telemetry postMessage from parent ep3-s2k-dash iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const data = event.data as { type?: string; odometerKm?: number } | null;
      if (!data || data.type !== 'ep3-dash:telemetry') return;
      const odo = Number(data.odometerKm);
      if (vehicle && Number.isFinite(odo) && odo > vehicle.currentOdometer && odo < 5_000_000) {
        void setManualOdometer(odo, vehicle.id);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [setManualOdometer, vehicle]);

  return {
    fuelIntent,
    clearFuelIntent: () => setFuelIntent(null),
    maintenanceIntent,
    clearMaintenanceIntent: () => setMaintenanceIntent(null),
  };
}
