import Dexie, { type Table } from 'dexie';
import type {
  Vehicle,
  MaintenanceRecord,
  FuelRecord,
  Reminder,
  VehicleDocument,
  TireSet,
  RecallAck,
} from '../models';

class MotoTrackDB extends Dexie {
  vehicles!: Table<Vehicle, string>;
  maintenanceRecords!: Table<MaintenanceRecord, string>;
  fuelRecords!: Table<FuelRecord, string>;
  reminders!: Table<Reminder, string>;
  documents!: Table<VehicleDocument, string>;
  tireSets!: Table<TireSet, string>;
  recallAcks!: Table<RecallAck, string>;

  constructor() {
    super('MotoTrackDB');
    this.version(1).stores({
      vehicles: 'id, updatedAt',
      maintenanceRecords: 'id, vehicleId, category, date, odometer',
      fuelRecords: 'id, vehicleId, date, odometer',
      reminders: 'id, vehicleId, serviceType, isActive',
    });
    // v2: add createdAt index to vehicles so orderBy('createdAt') works
    this.version(2).stores({
      vehicles: 'id, updatedAt, createdAt',
    });
    // v3: GloveBox document storage
    this.version(3).stores({
      documents: 'id, vehicleId, type',
    });
    // v4: legacy gamification table (dropped in v7)
    this.version(4).stores({
      unlockedAchievements: 'id, vehicleId, achievementId, seen, [vehicleId+achievementId]',
    });
    // v6: legacy health-score snapshots (dropped in v7)
    this.version(6).stores({
      healthScoreSnapshots: 'id, vehicleId, date, [vehicleId+date]',
    });
    // v7: pure utility + sync tombstones + tireSets + recallAcks
    this.version(7).stores({
      vehicles: 'id, updatedAt, createdAt, deletedAt',
      maintenanceRecords: 'id, vehicleId, category, date, odometer, updatedAt, deletedAt',
      fuelRecords: 'id, vehicleId, date, odometer, updatedAt, deletedAt',
      reminders: 'id, vehicleId, serviceType, isActive, updatedAt, deletedAt',
      documents: 'id, vehicleId, type, updatedAt, deletedAt',
      tireSets: 'id, vehicleId, mounted, updatedAt, deletedAt',
      recallAcks: 'id, vehicleId, &[vehicleId+campaignNumber], updatedAt, deletedAt',
      unlockedAchievements: null,
      healthScoreSnapshots: null,
    });
  }
}

export const db = new MotoTrackDB();
