import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchRecalls, type Recall } from '../utils/recalls';
import { useGarage } from '../context/GarageContext';
import type { Vehicle } from '../models';

interface UseRecallsResult {
  recalls: Recall[];
  loading: boolean;
  unacknowledged: Recall[];
  hasDoNotDrive: boolean;
  acknowledge: (campaignNumber: string) => void;
  unacknowledge: (campaignNumber: string) => void;
}

export function useRecalls(vehicle: Vehicle | null | undefined): UseRecallsResult {
  const { recallAcks, acknowledgeRecall, unacknowledgeRecall } = useGarage();
  const [recalls, setRecalls] = useState<Recall[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!vehicle?.year || !vehicle?.make || !vehicle?.model) {
      setRecalls([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchRecalls(vehicle)
      .then((r) => {
        if (!cancelled) setRecalls(r);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicle]);

  const ackedSet = useMemo(
    () =>
      new Set(
        vehicle
          ? recallAcks.filter((a) => a.vehicleId === vehicle.id).map((a) => a.campaignNumber)
          : [],
      ),
    [recallAcks, vehicle],
  );

  const unacknowledged = useMemo(
    () => recalls.filter((r) => !ackedSet.has(r.campaignNumber)),
    [recalls, ackedSet],
  );

  const hasDoNotDrive = unacknowledged.some((r) => r.parkIt);

  const acknowledge = useCallback(
    (campaignNumber: string) => {
      if (!vehicle) return;
      void acknowledgeRecall(vehicle.id, campaignNumber);
    },
    [vehicle, acknowledgeRecall],
  );

  const unacknowledge = useCallback(
    (campaignNumber: string) => {
      if (!vehicle) return;
      void unacknowledgeRecall(vehicle.id, campaignNumber);
    },
    [vehicle, unacknowledgeRecall],
  );

  return { recalls, loading, unacknowledged, hasDoNotDrive, acknowledge, unacknowledge };
}
