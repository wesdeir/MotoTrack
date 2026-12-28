export type MaintenanceCategory =
  | 'oil-change'
  | 'brakes'
  | 'wheel-bearing'
  | 'tires'
  | 'coolant'
  | 'transmission-fluid'
  | 'brake-fluid'
  | 'power-steering-fluid'
  | 'spark-plugs'
  | 'filter'
  | 'inspection'
  | 'other';

export const CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  'oil-change': 'Oil Change',
  brakes: 'Brakes',
  'wheel-bearing': 'Wheel Bearing',
  tires: 'Tires',
  coolant: 'Coolant',
  'transmission-fluid': 'Transmission Fluid',
  'brake-fluid': 'Brake Fluid',
  'power-steering-fluid': 'Power Steering Fluid',
  'spark-plugs': 'Spark Plugs',
  filter: 'Filter',
  inspection: 'Inspection',
  other: 'Other',
};

export const CATEGORY_LIST: { value: MaintenanceCategory; label: string }[] = (
  Object.keys(CATEGORY_LABELS) as MaintenanceCategory[]
).map((value) => ({ value, label: CATEGORY_LABELS[value] }));

export type ExpenseType = 'maintenance' | 'repair' | 'mod';

export const EXPENSE_TYPES: { value: ExpenseType; label: string }[] = [
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Repair' },
  { value: 'mod', label: 'Mod' },
];

export interface PartUsed {
  name: string;
  partNumber?: string;
  cost: number;
}

export interface Vehicle {
  id: string;
  nickname: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  engine?: string;
  vin?: string;
  currentOdometer: number;
  /** Optional manual baseline odometer (keeps inline manual odometer bumps from reverting). */
  manualOdometer?: number;
  /** OEM fuel-tank capacity in litres. Auto-populated from EPA after VIN decode where available. */
  tankSizeLitres?: number;
  units: 'km' | 'miles';
  fuelUnits: 'litres' | 'gallons';
  currency: 'CAD' | 'USD';
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  category: MaintenanceCategory;
  expenseType?: ExpenseType;
  title: string;
  date: Date;
  odometer: number;
  notes?: string;
  parts?: PartUsed[];
  laborCost: number;
  partsCost: number;
  tax: number;
  totalCost: number;
  shop?: string;
  receiptImage?: string;
  receiptFileName?: string;
  /** Legacy fields kept optional for v1.4 import compatibility. */
  nextDueKm?: number;
  nextDueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type FuelGrade = 'regular' | 'mid-grade' | 'premium' | 'diesel' | 'e85';

export const FUEL_GRADES: { value: FuelGrade; label: string }[] = [
  { value: 'regular', label: 'Regular (87)' },
  { value: 'mid-grade', label: 'Mid-Grade (89)' },
  { value: 'premium', label: 'Premium (91+)' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'e85', label: 'E85' },
];

export interface FuelRecord {
  id: string;
  vehicleId: string;
  date: Date;
  odometer: number;
  litres: number;
  totalCost: number;
  pricePerLitre?: number;
  fuelGrade?: FuelGrade;
  fullTank: boolean;
  /** True when the user forgot to log a previous fill-up; breaks the economy chain cleanly. */
  missedPreviousFill?: boolean;
  notes?: string;
  // Computed by enrichFuelRecords() — not stored in DB
  kmTravelled?: number;
  lPer100km?: number;
  kmPerL?: number;
  costPerKm?: number;
  /** Litres consumed across the full-tank interval (used for weighted average economy). */
  intervalLitres?: number;
  /** Total cost across the full-tank interval (includes partial fills in between). */
  intervalCost?: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type ReminderMode = 'km' | 'months' | 'both' | 'date';

export type ReminderStatus = 'needs-baseline' | 'ok' | 'due-soon' | 'due-now' | 'overdue';

export interface Reminder {
  id: string;
  vehicleId: string;
  serviceType: MaintenanceCategory;
  title: string;
  mode: ReminderMode;
  intervalKm?: number;
  intervalMonths?: number;
  dueDate?: Date;
  lastServiceOdometer?: number;
  lastServiceDate?: Date;
  isActive: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface VehicleDocument {
  id: string;
  vehicleId: string;
  type: 'insurance' | 'registration' | 'warranty' | 'other';
  title: string;
  imageData: string;
  fileName?: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface ReminderWithStatus extends Reminder {
  status: ReminderStatus;
  kmUntilDue?: number;
  daysUntilDue?: number;
  estimatedDueDate?: Date;
  progressPercent?: number;
  /** Which constraint triggered urgency when mode === 'both'. */
  limitingFactor?: 'km' | 'months';
}

export type TireSeason = 'summer' | 'winter' | 'all-season';

export const TIRE_SEASONS: { value: TireSeason; label: string }[] = [
  { value: 'summer', label: 'Summer' },
  { value: 'winter', label: 'Winter' },
  { value: 'all-season', label: 'All-Season' },
];

export interface TireSet {
  id: string;
  vehicleId: string;
  name: string;
  season: TireSeason;
  size?: string;
  mounted: boolean;
  mountedAtOdometer?: number;
  /** Total km driven prior to the current mount stint. */
  accumulatedKm: number;
  treadMm?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface RecallAck {
  id: string;
  vehicleId: string;
  campaignNumber: string;
  resolvedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}
