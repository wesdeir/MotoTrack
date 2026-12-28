import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { calculateAvgKmPerDay, enrichFuelRecords } from '../utils/fuelCalc';
import { getReminderWithStatus, sortRemindersByUrgency } from '../utils/reminderLogic';
import type {
  FuelRecord,
  MaintenanceRecord,
  RecallAck,
  Reminder,
  ReminderWithStatus,
  TireSet,
  Vehicle,
  VehicleDocument,
} from '../models';

const STORAGE_KEY = 'mototrack_active_vehicle';
export const LOCAL_WRITE_EVENT = 'mototrack:local-write';

export function emitLocalWrite(): void {
  window.dispatchEvent(new Event(LOCAL_WRITE_EVENT));
}

async function reconcileVehicleOdometer(vehicleId: string): Promise<void> {
  const [vehicle, fuel, maint] = await Promise.all([
    db.vehicles.get(vehicleId),
    db.fuelRecords.where('vehicleId').equals(vehicleId).toArray(),
    db.maintenanceRecords.where('vehicleId').equals(vehicleId).toArray(),
  ]);
  if (!vehicle || vehicle.deletedAt) return;

  let maxRecordOdo = 0;
  for (const r of fuel) {
    if (!r.deletedAt && r.odometer > maxRecordOdo) maxRecordOdo = r.odometer;
  }
  for (const r of maint) {
    if (!r.deletedAt && r.odometer > maxRecordOdo) maxRecordOdo = r.odometer;
  }
  const manual = vehicle.manualOdometer ?? 0;
  const nextOdo = Math.max(maxRecordOdo, manual);
  if (nextOdo !== vehicle.currentOdometer) {
    await db.vehicles.update(vehicleId, {
      currentOdometer: nextOdo,
      updatedAt: new Date(),
    });
  }
}

export interface GarageContextValue {
  // Loading / vehicle
  vehicle: Vehicle | null | undefined;
  allVehicles: Vehicle[];
  activeId: string | null;
  switchVehicle: (id: string) => void;
  addVehicle: (data: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateVehicle: (id: string, data: Partial<Omit<Vehicle, 'id' | 'createdAt'>>) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;
  setManualOdometer: (km: number, vehicleId?: string) => Promise<void>;

  // Maintenance
  maintenance: MaintenanceRecord[];
  addMaintenance: (data: Omit<MaintenanceRecord, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateMaintenance: (id: string, data: Partial<Omit<MaintenanceRecord, 'id' | 'createdAt'>>) => Promise<void>;
  deleteMaintenance: (id: string) => Promise<void>;

  // Fuel (enriched, newest-first)
  fuel: FuelRecord[];
  avgKmPerDay: number | null;
  addFuel: (
    data: Omit<FuelRecord, 'id' | 'createdAt' | 'updatedAt' | 'kmTravelled' | 'lPer100km' | 'kmPerL' | 'costPerKm' | 'intervalLitres' | 'intervalCost'>,
  ) => Promise<string>;
  updateFuel: (
    id: string,
    data: Partial<Omit<FuelRecord, 'id' | 'createdAt' | 'kmTravelled' | 'lPer100km' | 'kmPerL' | 'costPerKm' | 'intervalLitres' | 'intervalCost'>>,
  ) => Promise<void>;
  deleteFuel: (id: string) => Promise<void>;

  // Reminders (enriched, sorted by urgency)
  reminders: ReminderWithStatus[];
  urgentCount: number;
  addReminder: (data: Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateReminder: (id: string, data: Partial<Omit<Reminder, 'id' | 'createdAt'>>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;

  // Documents (GloveBox)
  documents: VehicleDocument[];
  addDocument: (data: Omit<VehicleDocument, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateDocument: (id: string, data: Partial<Omit<VehicleDocument, 'id' | 'createdAt'>>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;

  // Tire sets
  tireSets: TireSet[];
  activeTireSet: TireSet | null;
  addTireSet: (data: Omit<TireSet, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateTireSet: (id: string, data: Partial<Omit<TireSet, 'id' | 'createdAt'>>) => Promise<void>;
  deleteTireSet: (id: string) => Promise<void>;
  swapTireSet: (targetId: string, odometerKm: number, logMaintenance?: boolean) => Promise<void>;

  // Recall acknowledgements
  recallAcks: RecallAck[];
  acknowledgeRecall: (vehicleId: string, campaignNumber: string) => Promise<void>;
  unacknowledgeRecall: (vehicleId: string, campaignNumber: string) => Promise<void>;
}

const GarageContext = createContext<GarageContextValue | null>(null);

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const rawVehicles = useLiveQuery(
    () => db.vehicles.orderBy('createdAt').toArray(),
    [],
  );

  const allVehicles = useMemo(
    () => (rawVehicles ?? []).filter((v) => !v.deletedAt),
    [rawVehicles],
  );

  // Keep activeId synced with existing non-deleted vehicles
  useEffect(() => {
    if (rawVehicles === undefined) return;
    if (allVehicles.length === 0) {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
      if (activeId !== null) setActiveId(null);
      return;
    }
    if (activeId && allVehicles.some((v) => v.id === activeId)) {
      return;
    }
    const nextId = allVehicles[0].id;
    try { localStorage.setItem(STORAGE_KEY, nextId); } catch { /* noop */ }
    setActiveId(nextId);
  }, [rawVehicles, allVehicles, activeId]);

  const vehicle: Vehicle | null | undefined =
    rawVehicles === undefined
      ? undefined
      : allVehicles.find((v) => v.id === activeId) ?? null;

  const vehicleId = vehicle?.id;

  const rawMaintenance = useLiveQuery(
    () =>
      vehicleId
        ? db.maintenanceRecords.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as MaintenanceRecord[]),
    [vehicleId],
  );

  const rawFuel = useLiveQuery(
    () =>
      vehicleId
        ? db.fuelRecords.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as FuelRecord[]),
    [vehicleId],
  );

  const rawReminders = useLiveQuery(
    () =>
      vehicleId
        ? db.reminders.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as Reminder[]),
    [vehicleId],
  );

  const rawDocuments = useLiveQuery(
    () =>
      vehicleId
        ? db.documents.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as VehicleDocument[]),
    [vehicleId],
  );

  const rawTireSets = useLiveQuery(
    () =>
      vehicleId
        ? db.tireSets.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as TireSet[]),
    [vehicleId],
  );

  const rawRecallAcks = useLiveQuery(
    () =>
      vehicleId
        ? db.recallAcks.where('vehicleId').equals(vehicleId).toArray()
        : Promise.resolve([] as RecallAck[]),
    [vehicleId],
  );

  const maintenance = useMemo(
    () =>
      (rawMaintenance ?? [])
        .filter((r) => !r.deletedAt)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [rawMaintenance],
  );

  const fuel = useMemo(
    () => enrichFuelRecords((rawFuel ?? []).filter((r) => !r.deletedAt)),
    [rawFuel],
  );

  const avgKmPerDay = useMemo(
    () => calculateAvgKmPerDay(fuel, maintenance),
    [fuel, maintenance],
  );

  const currentOdometer = vehicle?.currentOdometer ?? 0;

  const reminders = useMemo<ReminderWithStatus[]>(() => {
    const active = (rawReminders ?? []).filter((r) => !r.deletedAt);
    const today = new Date();
    const enriched = active.map((r) =>
      getReminderWithStatus(r, currentOdometer, today, avgKmPerDay),
    );
    return sortRemindersByUrgency(enriched, avgKmPerDay);
  }, [rawReminders, currentOdometer, avgKmPerDay]);

  const urgentCount = useMemo(
    () =>
      reminders.filter(
        (r) => r.status === 'overdue' || r.status === 'due-now' || r.status === 'due-soon',
      ).length,
    [reminders],
  );

  const documents = useMemo(
    () => (rawDocuments ?? []).filter((d) => !d.deletedAt),
    [rawDocuments],
  );

  const tireSets = useMemo(
    () => (rawTireSets ?? []).filter((t) => !t.deletedAt),
    [rawTireSets],
  );

  const activeTireSet = useMemo(
    () => tireSets.find((t) => t.mounted) ?? null,
    [tireSets],
  );

  const recallAcks = useMemo(
    () => (rawRecallAcks ?? []).filter((a) => !a.deletedAt),
    [rawRecallAcks],
  );

  // --- Vehicle CRUD ---
  const switchVehicle = useCallback((id: string) => {
    try { localStorage.setItem(STORAGE_KEY, id); } catch { /* noop */ }
    setActiveId(id);
  }, []);

  const addVehicle = useCallback(
    async (data: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.vehicles.add({
        ...data,
        id,
        manualOdometer: data.manualOdometer ?? data.currentOdometer,
        createdAt: now,
        updatedAt: now,
      });
      try { localStorage.setItem(STORAGE_KEY, id); } catch { /* noop */ }
      setActiveId(id);
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateVehicle = useCallback(
    async (id: string, data: Partial<Omit<Vehicle, 'id' | 'createdAt'>>) => {
      await db.vehicles.update(id, { ...data, updatedAt: new Date() });
      emitLocalWrite();
    },
    [],
  );

  const setManualOdometer = useCallback(
    async (km: number, targetVehicleId?: string) => {
      const id = targetVehicleId ?? vehicleId;
      if (!id || !Number.isFinite(km) || km < 0) return;
      const v = await db.vehicles.get(id);
      if (!v) return;
      const rounded = Math.round(km);
      await db.vehicles.update(id, {
        manualOdometer: rounded,
        currentOdometer: Math.max(rounded, v.currentOdometer),
        updatedAt: new Date(),
      });
      await reconcileVehicleOdometer(id);
      emitLocalWrite();
    },
    [vehicleId],
  );

  const deleteVehicle = useCallback(async (id: string) => {
    const now = new Date();
    const markDeleted = { deletedAt: now, updatedAt: now };
    await db.transaction(
      'rw',
      [
        db.vehicles,
        db.maintenanceRecords,
        db.fuelRecords,
        db.reminders,
        db.documents,
        db.tireSets,
        db.recallAcks,
      ],
      async () => {
        await db.vehicles.update(id, markDeleted);
        await Promise.all([
          db.maintenanceRecords.where('vehicleId').equals(id).modify(markDeleted),
          db.fuelRecords.where('vehicleId').equals(id).modify(markDeleted),
          db.reminders.where('vehicleId').equals(id).modify(markDeleted),
          db.documents.where('vehicleId').equals(id).modify(markDeleted),
          db.tireSets.where('vehicleId').equals(id).modify(markDeleted),
          db.recallAcks.where('vehicleId').equals(id).modify(markDeleted),
        ]);
      },
    );
    emitLocalWrite();
  }, []);

  // --- Maintenance CRUD ---
  const addMaintenance = useCallback(
    async (data: Omit<MaintenanceRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.maintenanceRecords.add({
        ...data,
        expenseType: data.expenseType ?? 'maintenance',
        id,
        createdAt: now,
        updatedAt: now,
      });
      await reconcileVehicleOdometer(data.vehicleId);
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateMaintenance = useCallback(
    async (id: string, data: Partial<Omit<MaintenanceRecord, 'id' | 'createdAt'>>) => {
      const existing = await db.maintenanceRecords.get(id);
      await db.maintenanceRecords.update(id, { ...data, updatedAt: new Date() });
      const targetVid = data.vehicleId ?? existing?.vehicleId;
      if (targetVid) await reconcileVehicleOdometer(targetVid);
      emitLocalWrite();
    },
    [],
  );

  const deleteMaintenance = useCallback(async (id: string) => {
    const existing = await db.maintenanceRecords.get(id);
    const now = new Date();
    await db.maintenanceRecords.update(id, { deletedAt: now, updatedAt: now });
    if (existing?.vehicleId) await reconcileVehicleOdometer(existing.vehicleId);
    emitLocalWrite();
  }, []);

  // --- Fuel CRUD ---
  const addFuel = useCallback(
    async (
      data: Omit<FuelRecord, 'id' | 'createdAt' | 'updatedAt' | 'kmTravelled' | 'lPer100km' | 'kmPerL' | 'costPerKm' | 'intervalLitres' | 'intervalCost'>,
    ): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.fuelRecords.add({
        ...data,
        id,
        createdAt: now,
        updatedAt: now,
      });
      await reconcileVehicleOdometer(data.vehicleId);
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateFuel = useCallback(
    async (
      id: string,
      data: Partial<Omit<FuelRecord, 'id' | 'createdAt' | 'kmTravelled' | 'lPer100km' | 'kmPerL' | 'costPerKm' | 'intervalLitres' | 'intervalCost'>>,
    ) => {
      const existing = await db.fuelRecords.get(id);
      await db.fuelRecords.update(id, { ...data, updatedAt: new Date() });
      const targetVid = data.vehicleId ?? existing?.vehicleId;
      if (targetVid) await reconcileVehicleOdometer(targetVid);
      emitLocalWrite();
    },
    [],
  );

  const deleteFuel = useCallback(async (id: string) => {
    const existing = await db.fuelRecords.get(id);
    const now = new Date();
    await db.fuelRecords.update(id, { deletedAt: now, updatedAt: now });
    if (existing?.vehicleId) await reconcileVehicleOdometer(existing.vehicleId);
    emitLocalWrite();
  }, []);

  // --- Reminders CRUD ---
  const addReminder = useCallback(
    async (data: Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.reminders.add({ ...data, id, createdAt: now, updatedAt: now });
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateReminder = useCallback(
    async (id: string, data: Partial<Omit<Reminder, 'id' | 'createdAt'>>) => {
      await db.reminders.update(id, { ...data, updatedAt: new Date() });
      emitLocalWrite();
    },
    [],
  );

  const deleteReminder = useCallback(async (id: string) => {
    const now = new Date();
    await db.reminders.update(id, { deletedAt: now, updatedAt: now });
    emitLocalWrite();
  }, []);

  // --- Documents CRUD ---
  const addDocument = useCallback(
    async (data: Omit<VehicleDocument, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.documents.add({ ...data, id, createdAt: now, updatedAt: now });
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateDocument = useCallback(
    async (id: string, data: Partial<Omit<VehicleDocument, 'id' | 'createdAt'>>) => {
      await db.documents.update(id, { ...data, updatedAt: new Date() });
      emitLocalWrite();
    },
    [],
  );

  const deleteDocument = useCallback(async (id: string) => {
    const now = new Date();
    await db.documents.update(id, { deletedAt: now, updatedAt: now });
    emitLocalWrite();
  }, []);

  // --- Tire Sets CRUD ---
  const addTireSet = useCallback(
    async (data: Omit<TireSet, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
      const now = new Date();
      const id = crypto.randomUUID();
      await db.tireSets.add({ ...data, id, createdAt: now, updatedAt: now });
      emitLocalWrite();
      return id;
    },
    [],
  );

  const updateTireSet = useCallback(
    async (id: string, data: Partial<Omit<TireSet, 'id' | 'createdAt'>>) => {
      await db.tireSets.update(id, { ...data, updatedAt: new Date() });
      emitLocalWrite();
    },
    [],
  );

  const deleteTireSet = useCallback(async (id: string) => {
    const now = new Date();
    await db.tireSets.update(id, { deletedAt: now, updatedAt: now });
    emitLocalWrite();
  }, []);

  const swapTireSet = useCallback(
    async (targetId: string, odometerKm: number, logMaintenance = false) => {
      const target = await db.tireSets.get(targetId);
      if (!target || target.deletedAt) return;
      const now = new Date();
      const vSets = await db.tireSets.where('vehicleId').equals(target.vehicleId).toArray();
      const outgoing = vSets.find((s) => !s.deletedAt && s.mounted && s.id !== targetId);

      await db.transaction('rw', [db.tireSets, db.maintenanceRecords], async () => {
        if (outgoing) {
          const stintKm =
            outgoing.mountedAtOdometer != null
              ? Math.max(0, odometerKm - outgoing.mountedAtOdometer)
              : 0;
          await db.tireSets.update(outgoing.id, {
            mounted: false,
            mountedAtOdometer: undefined,
            accumulatedKm: outgoing.accumulatedKm + stintKm,
            updatedAt: now,
          });
        }
        await db.tireSets.update(targetId, {
          mounted: true,
          mountedAtOdometer: odometerKm,
          updatedAt: now,
        });
        if (logMaintenance) {
          await db.maintenanceRecords.add({
            id: crypto.randomUUID(),
            vehicleId: target.vehicleId,
            category: 'tires',
            expenseType: 'maintenance',
            title: outgoing
              ? `Tire Swap (${outgoing.name} -> ${target.name})`
              : `Mounted ${target.name}`,
            date: now,
            odometer: odometerKm,
            laborCost: 0,
            partsCost: 0,
            tax: 0,
            totalCost: 0,
            createdAt: now,
            updatedAt: now,
          });
        }
      });
      await reconcileVehicleOdometer(target.vehicleId);
      emitLocalWrite();
    },
    [],
  );

  // --- Recall Acks CRUD ---
  const acknowledgeRecall = useCallback(async (vid: string, campaignNumber: string) => {
    const now = new Date();
    const existing = await db.recallAcks
      .where('[vehicleId+campaignNumber]')
      .equals([vid, campaignNumber])
      .first();
    if (existing) {
      await db.recallAcks.update(existing.id, {
        deletedAt: undefined,
        resolvedAt: now,
        updatedAt: now,
      });
    } else {
      await db.recallAcks.add({
        id: crypto.randomUUID(),
        vehicleId: vid,
        campaignNumber,
        resolvedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
    emitLocalWrite();
  }, []);

  const unacknowledgeRecall = useCallback(async (vid: string, campaignNumber: string) => {
    const now = new Date();
    const existing = await db.recallAcks
      .where('[vehicleId+campaignNumber]')
      .equals([vid, campaignNumber])
      .first();
    if (existing) {
      await db.recallAcks.update(existing.id, {
        deletedAt: now,
        updatedAt: now,
      });
      emitLocalWrite();
    }
  }, []);

  const value = useMemo<GarageContextValue>(
    () => ({
      vehicle,
      allVehicles,
      activeId,
      switchVehicle,
      addVehicle,
      updateVehicle,
      deleteVehicle,
      setManualOdometer,
      maintenance,
      addMaintenance,
      updateMaintenance,
      deleteMaintenance,
      fuel,
      avgKmPerDay,
      addFuel,
      updateFuel,
      deleteFuel,
      reminders,
      urgentCount,
      addReminder,
      updateReminder,
      deleteReminder,
      documents,
      addDocument,
      updateDocument,
      deleteDocument,
      tireSets,
      activeTireSet,
      addTireSet,
      updateTireSet,
      deleteTireSet,
      swapTireSet,
      recallAcks,
      acknowledgeRecall,
      unacknowledgeRecall,
    }),
    [
      vehicle,
      allVehicles,
      activeId,
      switchVehicle,
      addVehicle,
      updateVehicle,
      deleteVehicle,
      setManualOdometer,
      maintenance,
      addMaintenance,
      updateMaintenance,
      deleteMaintenance,
      fuel,
      avgKmPerDay,
      addFuel,
      updateFuel,
      deleteFuel,
      reminders,
      urgentCount,
      addReminder,
      updateReminder,
      deleteReminder,
      documents,
      addDocument,
      updateDocument,
      deleteDocument,
      tireSets,
      activeTireSet,
      addTireSet,
      updateTireSet,
      deleteTireSet,
      swapTireSet,
      recallAcks,
      acknowledgeRecall,
      unacknowledgeRecall,
    ],
  );

  return <GarageContext.Provider value={value}>{children}</GarageContext.Provider>;
}

export function useGarage(): GarageContextValue {
  const ctx = useContext(GarageContext);
  if (!ctx) {
    throw new Error('useGarage must be used within GarageProvider');
  }
  return ctx;
}
