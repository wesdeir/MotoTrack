import {
  CATEGORY_LABELS,
  EXPENSE_TYPES,
  FUEL_GRADES,
  TIRE_SEASONS,
  type ExpenseType,
  type FuelGrade,
  type FuelRecord,
  type MaintenanceCategory,
  type MaintenanceRecord,
  type PartUsed,
  type RecallAck,
  type Reminder,
  type ReminderMode,
  type TireSeason,
  type TireSet,
  type Vehicle,
  type VehicleDocument,
} from '../models';
import { isSafeMediaDataUrl, sanitizeFileName } from './imageUtils';

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const MAX_RECORDS_PER_TABLE = 20_000;
const MAX_TEXT_LEN = 2_000;
const MAX_SHORT_LEN = 200;

const VALID_CATEGORIES = new Set<string>(Object.keys(CATEGORY_LABELS));
const VALID_EXPENSE_TYPES = new Set<string>(EXPENSE_TYPES.map((t) => t.value));
const VALID_FUEL_GRADES = new Set<string>(FUEL_GRADES.map((g) => g.value));
const VALID_REMINDER_MODES = new Set<ReminderMode>(['km', 'months', 'both', 'date']);
const VALID_DOC_TYPES = new Set<VehicleDocument['type']>(['insurance', 'registration', 'warranty', 'other']);
const VALID_CURRENCIES = new Set<Vehicle['currency']>(['CAD', 'USD']);
const VALID_UNITS = new Set<Vehicle['units']>(['km', 'miles']);
const VALID_FUEL_UNITS = new Set<Vehicle['fuelUnits']>(['litres', 'gallons']);
const VALID_TIRE_SEASONS = new Set<string>(TIRE_SEASONS.map((s) => s.value));

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export interface ValidatedBackup {
  vehicles: Vehicle[];
  maintenanceRecords: MaintenanceRecord[];
  fuelRecords: FuelRecord[];
  reminders: Reminder[];
  documents: VehicleDocument[];
  tireSets: TireSet[];
  recallAcks: RecallAck[];
}

function safeReviver(key: string, value: unknown): unknown {
  if (DANGEROUS_KEYS.has(key)) return undefined;
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return value;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asNonEmptyString(v: unknown, maxLen = MAX_SHORT_LEN): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function asOptionalString(v: unknown, maxLen = MAX_SHORT_LEN): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function asFiniteNumber(v: unknown, min = 0, max = 1e9): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

function asOptionalFiniteNumber(v: unknown, min = 0, max = 1e9): number | undefined {
  const n = asFiniteNumber(v, min, max);
  return n === null ? undefined : n;
}

function asValidDate(v: unknown, fallback?: Date): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return fallback ?? null;
}

function sanitizeVehicle(raw: unknown): Vehicle | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const nickname = asNonEmptyString(raw.nickname, MAX_SHORT_LEN);
  const make = asNonEmptyString(raw.make, MAX_SHORT_LEN);
  const model = asNonEmptyString(raw.model, MAX_SHORT_LEN);
  const maxYear = new Date().getFullYear() + 2;
  const year = asFiniteNumber(raw.year, 1900, maxYear);
  const currentOdometer = asFiniteNumber(raw.currentOdometer, 0, 20_000_000);
  if (!id || !nickname || !make || !model || year === null || currentOdometer === null) {
    return null;
  }

  const now = new Date();
  const vinRaw = asOptionalString(raw.vin, 32);
  const vin = vinRaw ? vinRaw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17) : undefined;

  return {
    id,
    nickname,
    year: Math.round(year),
    make,
    model,
    trim: asOptionalString(raw.trim, MAX_SHORT_LEN),
    engine: asOptionalString(raw.engine, MAX_SHORT_LEN),
    vin: vin || undefined,
    currentOdometer,
    manualOdometer: asOptionalFiniteNumber(raw.manualOdometer, 0, 20_000_000),
    tankSizeLitres: asOptionalFiniteNumber(raw.tankSizeLitres, 1, 2000),
    units: VALID_UNITS.has(raw.units as Vehicle['units']) ? (raw.units as Vehicle['units']) : 'km',
    fuelUnits: VALID_FUEL_UNITS.has(raw.fuelUnits as Vehicle['fuelUnits'])
      ? (raw.fuelUnits as Vehicle['fuelUnits'])
      : 'litres',
    currency: VALID_CURRENCIES.has(raw.currency as Vehicle['currency'])
      ? (raw.currency as Vehicle['currency'])
      : 'CAD',
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeParts(raw: unknown): PartUsed[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: PartUsed[] = [];
  for (const item of raw.slice(0, 200)) {
    if (!isRecord(item)) continue;
    const name = asNonEmptyString(item.name, MAX_SHORT_LEN);
    const cost = asFiniteNumber(item.cost, 0, 1_000_000);
    if (!name || cost === null) continue;
    out.push({ name, partNumber: asOptionalString(item.partNumber, 80), cost });
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeMaintenance(raw: unknown): MaintenanceRecord | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const title = asNonEmptyString(raw.title, MAX_SHORT_LEN);
  const date = asValidDate(raw.date);
  const odometer = asFiniteNumber(raw.odometer, 0, 20_000_000);
  if (!id || !vehicleId || !title || !date || odometer === null) return null;

  const category: MaintenanceCategory = VALID_CATEGORIES.has(String(raw.category))
    ? (raw.category as MaintenanceCategory)
    : 'other';
  const expenseType: ExpenseType = VALID_EXPENSE_TYPES.has(String(raw.expenseType))
    ? (raw.expenseType as ExpenseType)
    : 'maintenance';

  const laborCost = asFiniteNumber(raw.laborCost, 0, 10_000_000) ?? 0;
  const partsCost = asFiniteNumber(raw.partsCost, 0, 10_000_000) ?? 0;
  const tax = asFiniteNumber(raw.tax, 0, 10_000_000) ?? 0;
  const totalCost = asFiniteNumber(raw.totalCost, 0, 30_000_000) ?? laborCost + partsCost + tax;

  const receiptImage =
    typeof raw.receiptImage === 'string' && isSafeMediaDataUrl(raw.receiptImage)
      ? raw.receiptImage
      : undefined;
  const receiptFileName = receiptImage
    ? sanitizeFileName(
        asOptionalString(raw.receiptFileName, 120),
        receiptImage.startsWith('data:application/pdf') ? 'receipt.pdf' : 'receipt.jpg',
      )
    : undefined;

  const now = new Date();
  return {
    id,
    vehicleId,
    category,
    expenseType,
    title,
    date,
    odometer,
    notes: asOptionalString(raw.notes, MAX_TEXT_LEN),
    parts: sanitizeParts(raw.parts),
    laborCost,
    partsCost,
    tax,
    totalCost,
    shop: asOptionalString(raw.shop, MAX_SHORT_LEN),
    receiptImage,
    receiptFileName,
    nextDueKm: asOptionalFiniteNumber(raw.nextDueKm, 0, 20_000_000),
    nextDueDate: asValidDate(raw.nextDueDate) ?? undefined,
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeFuel(raw: unknown): FuelRecord | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const date = asValidDate(raw.date);
  const odometer = asFiniteNumber(raw.odometer, 0, 20_000_000);
  const litres = asFiniteNumber(raw.litres, 0.001, 5_000);
  const totalCost = asFiniteNumber(raw.totalCost, 0, 100_000);
  if (!id || !vehicleId || !date || odometer === null || litres === null || totalCost === null) {
    return null;
  }

  const now = new Date();
  return {
    id,
    vehicleId,
    date,
    odometer,
    litres,
    totalCost,
    pricePerLitre: asOptionalFiniteNumber(raw.pricePerLitre, 0, 1_000),
    fuelGrade: VALID_FUEL_GRADES.has(String(raw.fuelGrade)) ? (raw.fuelGrade as FuelGrade) : undefined,
    fullTank: typeof raw.fullTank === 'boolean' ? raw.fullTank : true,
    missedPreviousFill: raw.missedPreviousFill === true ? true : undefined,
    notes: asOptionalString(raw.notes, MAX_TEXT_LEN),
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeReminder(raw: unknown): Reminder | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const title = asNonEmptyString(raw.title, MAX_SHORT_LEN);
  if (!id || !vehicleId || !title) return null;

  const now = new Date();
  return {
    id,
    vehicleId,
    serviceType: VALID_CATEGORIES.has(String(raw.serviceType))
      ? (raw.serviceType as MaintenanceCategory)
      : 'other',
    title,
    mode: VALID_REMINDER_MODES.has(raw.mode as ReminderMode) ? (raw.mode as ReminderMode) : 'km',
    intervalKm: asOptionalFiniteNumber(raw.intervalKm, 1, 1_000_000),
    intervalMonths: asOptionalFiniteNumber(raw.intervalMonths, 1, 600),
    dueDate: asValidDate(raw.dueDate) ?? undefined,
    lastServiceOdometer: asOptionalFiniteNumber(raw.lastServiceOdometer, 0, 20_000_000),
    lastServiceDate: asValidDate(raw.lastServiceDate) ?? undefined,
    isActive: typeof raw.isActive === 'boolean' ? raw.isActive : true,
    notes: asOptionalString(raw.notes, MAX_TEXT_LEN),
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeDocument(raw: unknown): VehicleDocument | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const title = asNonEmptyString(raw.title, MAX_SHORT_LEN);
  const imageData =
    typeof raw.imageData === 'string' && isSafeMediaDataUrl(raw.imageData) ? raw.imageData : null;
  if (!id || !vehicleId || !title || !imageData) return null;

  const now = new Date();
  const fallbackExt = imageData.startsWith('data:application/pdf') ? '.pdf' : '.jpg';
  return {
    id,
    vehicleId,
    type: VALID_DOC_TYPES.has(raw.type as VehicleDocument['type'])
      ? (raw.type as VehicleDocument['type'])
      : 'other',
    title,
    imageData,
    fileName: raw.fileName
      ? sanitizeFileName(asOptionalString(raw.fileName, 120), `document${fallbackExt}`, fallbackExt)
      : undefined,
    expiresAt: asValidDate(raw.expiresAt) ?? undefined,
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeTireSet(raw: unknown): TireSet | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const name = asNonEmptyString(raw.name, MAX_SHORT_LEN);
  if (!id || !vehicleId || !name) return null;
  const now = new Date();
  return {
    id,
    vehicleId,
    name,
    season: VALID_TIRE_SEASONS.has(String(raw.season)) ? (raw.season as TireSeason) : 'all-season',
    size: asOptionalString(raw.size, 40),
    mounted: raw.mounted === true,
    mountedAtOdometer: asOptionalFiniteNumber(raw.mountedAtOdometer, 0, 20_000_000),
    accumulatedKm: asFiniteNumber(raw.accumulatedKm, 0, 20_000_000) ?? 0,
    treadMm: asOptionalFiniteNumber(raw.treadMm, 0, 30),
    notes: asOptionalString(raw.notes, MAX_TEXT_LEN),
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeRecallAck(raw: unknown): RecallAck | null {
  if (!isRecord(raw)) return null;
  const id = asNonEmptyString(raw.id, 100);
  const vehicleId = asNonEmptyString(raw.vehicleId, 100);
  const campaignNumber = asNonEmptyString(raw.campaignNumber, 40);
  if (!id || !vehicleId || !campaignNumber) return null;
  const now = new Date();
  return {
    id,
    vehicleId,
    campaignNumber,
    resolvedAt: asValidDate(raw.resolvedAt, now)!,
    createdAt: asValidDate(raw.createdAt, now)!,
    updatedAt: asValidDate(raw.updatedAt, now)!,
    deletedAt: asValidDate(raw.deletedAt) ?? undefined,
  };
}

function sanitizeArray<T>(raw: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw.slice(0, MAX_RECORDS_PER_TABLE)) {
    const clean = fn(item);
    if (clean) out.push(clean);
  }
  return out;
}

export async function parseAndValidateBackup(file: File): Promise<ValidatedBackup> {
  if (file.size > MAX_BACKUP_BYTES) {
    throw new Error('Backup file is too large (max 50 MB)');
  }
  const text = await file.text();
  const parsed: unknown = JSON.parse(text, safeReviver);
  if (!isRecord(parsed)) {
    throw new Error('Invalid backup format');
  }

  const backup: ValidatedBackup = {
    vehicles: sanitizeArray(parsed.vehicles, sanitizeVehicle),
    maintenanceRecords: sanitizeArray(parsed.maintenanceRecords, sanitizeMaintenance),
    fuelRecords: sanitizeArray(parsed.fuelRecords, sanitizeFuel),
    reminders: sanitizeArray(parsed.reminders, sanitizeReminder),
    documents: sanitizeArray(parsed.documents, sanitizeDocument),
    tireSets: sanitizeArray(parsed.tireSets, sanitizeTireSet),
    recallAcks: sanitizeArray(parsed.recallAcks, sanitizeRecallAck),
  };

  const totalCount =
    backup.vehicles.length +
    backup.maintenanceRecords.length +
    backup.fuelRecords.length +
    backup.reminders.length +
    backup.documents.length +
    backup.tireSets.length +
    backup.recallAcks.length;

  if (totalCount === 0) {
    throw new Error('Backup contains no valid records');
  }

  return backup;
}
