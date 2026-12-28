import type { MaintenanceCategory, ReminderMode, Vehicle } from '../models';

interface ScheduledService {
  category: MaintenanceCategory;
  title: string;
  intervalKm?: number;
  intervalMonths?: number;
  notes?: string;
  defaultSelected?: boolean;
}

export interface RecommendedReminder {
  serviceType: MaintenanceCategory;
  title: string;
  mode: ReminderMode;
  intervalKm?: number;
  intervalMonths?: number;
  notes?: string;
  defaultSelected: boolean;
}

const GENERIC_SCHEDULE: ScheduledService[] = [
  { category: 'oil-change',           title: 'Oil Change',                 intervalKm: 8_000,  intervalMonths: 6,  defaultSelected: true,  notes: 'Conventional oil. Bump to 12-16k for full synthetic.' },
  { category: 'tires',                title: 'Tire Rotation',              intervalKm: 10_000, defaultSelected: true },
  { category: 'brakes',               title: 'Brake Inspection',           intervalKm: 24_000, intervalMonths: 12, defaultSelected: true },
  { category: 'filter',               title: 'Engine Air Filter',          intervalKm: 24_000, intervalMonths: 24, defaultSelected: true },
  { category: 'filter',               title: 'Cabin Air Filter',           intervalKm: 24_000, intervalMonths: 12, defaultSelected: true },
  { category: 'brake-fluid',          title: 'Brake Fluid Flush',          intervalKm: 48_000, intervalMonths: 24, defaultSelected: true },
  { category: 'coolant',              title: 'Coolant Flush',              intervalKm: 80_000, intervalMonths: 60, defaultSelected: true },
  { category: 'transmission-fluid',   title: 'Transmission Fluid',         intervalKm: 96_000, intervalMonths: 48, defaultSelected: false, notes: 'Check owner manual for manual vs auto interval.' },
  { category: 'spark-plugs',          title: 'Spark Plugs',                intervalKm: 96_000, defaultSelected: true,  notes: 'Iridium plugs can go 100k–160k km.' },
  { category: 'power-steering-fluid', title: 'Power Steering Fluid',       intervalKm: 80_000, intervalMonths: 60, defaultSelected: false, notes: 'Skip if EPS (electric power steering).' },
  { category: 'inspection',           title: 'Annual Safety Inspection',   intervalMonths: 12, defaultSelected: true },
];

/** Dedicated schedule tuned for a 2002 Canadian Honda Civic SiR (EP3, K20A3, EPS, 5MT). */
export function getEp3K20Schedule(): RecommendedReminder[] {
  return [
    { serviceType: 'oil-change',         title: 'Engine Oil & Filter (5W-30)',      mode: 'both',   intervalKm: 6_000,  intervalMonths: 6,  notes: 'K20A3 synthetic. Check oil level every few fill-ups.', defaultSelected: true },
    { serviceType: 'tires',              title: 'Tire Rotation / Seasonal Swap',    mode: 'both',   intervalKm: 10_000, intervalMonths: 6,  notes: 'Pair with Summer/Winter wheel swap.', defaultSelected: true },
    { serviceType: 'transmission-fluid', title: 'Honda MTF Change (5-Speed)',       mode: 'both',   intervalKm: 40_000, intervalMonths: 36, notes: 'Use genuine Honda MTF only (~2.0 L).', defaultSelected: true },
    { serviceType: 'brake-fluid',        title: 'Brake Fluid Flush (DOT 3/4)',      mode: 'months', intervalMonths: 24,                     notes: 'Every 2 years regardless of km.', defaultSelected: true },
    { serviceType: 'filter',             title: 'Engine Air Filter',                mode: 'both',   intervalKm: 24_000, intervalMonths: 24, defaultSelected: true },
    { serviceType: 'filter',             title: 'Cabin Air Filter',                 mode: 'months', intervalMonths: 12,                     defaultSelected: true },
    { serviceType: 'brakes',             title: 'Brake Inspection & Slider Lube',   mode: 'both',   intervalKm: 20_000, intervalMonths: 12, notes: 'Canadian winter salt — keep rear calipers free.', defaultSelected: true },
    { serviceType: 'coolant',            title: 'Coolant Flush (Honda Type 2 Blue)',mode: 'both',   intervalKm: 80_000, intervalMonths: 60, defaultSelected: true },
    { serviceType: 'spark-plugs',        title: 'Spark Plugs (NGK Iridium)',        mode: 'km',     intervalKm: 96_000,                     notes: 'Torque carefully; check coil packs.', defaultSelected: true },
    { serviceType: 'inspection',         title: 'Valve Clearance Adjustment',       mode: 'km',     intervalKm: 80_000,                     notes: 'K20A3 cold check (Intake 0.21–0.25mm, Exhaust 0.28–0.32mm).', defaultSelected: true },
  ];
}

const MAKE_OVERRIDES: Record<string, Record<string, Partial<ScheduledService>>> = {
  toyota: {
    'oil-change': { intervalKm: 16_000, intervalMonths: 12, notes: 'Toyota 0W-20 synthetic — 16k km / 12 mo.' },
  },
  lexus: {
    'oil-change': { intervalKm: 16_000, intervalMonths: 12 },
  },
  honda: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12, notes: 'Honda synthetic — 12k km / 12 mo (6k for older K-series/severe duty).' },
  },
  acura: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  mazda: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 6 },
  },
  subaru: {
    'oil-change': { intervalKm: 10_000, intervalMonths: 6 },
  },
  ford: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  chevrolet: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  gmc: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  bmw: {
    'oil-change':  { intervalKm: 16_000, intervalMonths: 12 },
    'brake-fluid': { intervalKm: 0, intervalMonths: 24, notes: 'Every 2 years regardless of distance.' },
  },
  'mercedes-benz': {
    'oil-change':  { intervalKm: 16_000, intervalMonths: 12 },
    'brake-fluid': { intervalKm: 0, intervalMonths: 24 },
  },
  audi: {
    'oil-change': { intervalKm: 16_000, intervalMonths: 12 },
  },
  volkswagen: {
    'oil-change': { intervalKm: 16_000, intervalMonths: 12 },
  },
  porsche: {
    'oil-change': { intervalKm: 16_000, intervalMonths: 12 },
  },
  hyundai: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  kia: {
    'oil-change': { intervalKm: 12_000, intervalMonths: 12 },
  },
  nissan: {
    'oil-change': { intervalKm: 8_000, intervalMonths: 6 },
  },
  infiniti: {
    'oil-change': { intervalKm: 8_000, intervalMonths: 6 },
  },
  tesla: {
    'oil-change':           { intervalKm: 0, intervalMonths: 0 },
    'transmission-fluid':   { intervalKm: 0, intervalMonths: 0 },
    'spark-plugs':          { intervalKm: 0, intervalMonths: 0 },
    'power-steering-fluid': { intervalKm: 0, intervalMonths: 0 },
    'filter:Engine Air Filter': { intervalKm: 0, intervalMonths: 0 },
    coolant:                { intervalKm: 0, intervalMonths: 0 },
  },
};

const EV_MAKES = new Set(['tesla', 'rivian', 'lucid', 'polestar']);
const EV_EXCLUDED_CATEGORIES = new Set<MaintenanceCategory>([
  'transmission-fluid',
  'spark-plugs',
  'oil-change',
  'power-steering-fluid',
  'coolant',
]);

function isLikelyEv(vehicle: Vehicle): boolean {
  const make = vehicle.make.toLowerCase();
  if (EV_MAKES.has(make)) return true;
  const engine = vehicle.engine?.toLowerCase() ?? '';
  return /\belectric\b|\bev\b|battery/.test(engine);
}

export function isEp3Civic(vehicle: Vehicle): boolean {
  const make = vehicle.make.toLowerCase();
  const model = vehicle.model.toLowerCase();
  const trim = vehicle.trim?.toLowerCase() ?? '';
  const engine = vehicle.engine?.toLowerCase() ?? '';
  return (
    make === 'honda' &&
    model.includes('civic') &&
    (trim.includes('ep3') || trim.includes('sir') || engine.includes('k20'))
  );
}

export function getRecommendedReminders(vehicle: Vehicle): RecommendedReminder[] {
  if (isEp3Civic(vehicle)) {
    return getEp3K20Schedule();
  }

  const makeKey = vehicle.make.toLowerCase().trim();
  const overrides = MAKE_OVERRIDES[makeKey] ?? {};
  const ev = isLikelyEv(vehicle);

  const result: RecommendedReminder[] = [];

  for (const base of GENERIC_SCHEDULE) {
    const override =
      overrides[`${base.category}:${base.title}`] ?? overrides[base.category] ?? {};
    const merged: ScheduledService = { ...base, ...override };

    const km = merged.intervalKm ?? 0;
    const months = merged.intervalMonths ?? 0;
    if (km === 0 && months === 0) continue;

    if (ev && !overrides[base.category] && !overrides[`${base.category}:${base.title}`]) {
      if (EV_EXCLUDED_CATEGORIES.has(base.category) || base.title === 'Engine Air Filter') {
        continue;
      }
    }

    const mode: ReminderMode =
      km > 0 && months > 0 ? 'both' : km > 0 ? 'km' : 'months';

    result.push({
      serviceType: merged.category,
      title: merged.title,
      mode,
      intervalKm: km > 0 ? km : undefined,
      intervalMonths: months > 0 ? months : undefined,
      notes: merged.notes,
      defaultSelected: merged.defaultSelected ?? true,
    });
  }

  return result;
}
