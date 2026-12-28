import type { Vehicle } from '../models';

export interface VehicleForm {
  nickname: string;
  year: number | '';
  make: string;
  model: string;
  trim: string;
  engine: string;
  vin: string;
  currentOdometer: number | '';
  tankSizeLitres: number | '';
  units: Vehicle['units'];
  fuelUnits: Vehicle['fuelUnits'];
  currency: Vehicle['currency'];
}

export const CURRENCY_OPTIONS = [
  { value: 'CAD' as const, label: 'CAD ($)' },
  { value: 'USD' as const, label: 'USD ($)' },
];

export const DISTANCE_UNIT_OPTIONS = [
  { value: 'km' as const, label: 'Kilometres (km)' },
  { value: 'miles' as const, label: 'Miles (mi)' },
];

export const FUEL_UNIT_OPTIONS = [
  { value: 'litres' as const, label: 'Litres (L)' },
  { value: 'gallons' as const, label: 'US Gallons (gal)' },
];

export function emptyVehicleForm(): VehicleForm {
  return {
    nickname: '',
    year: '',
    make: '',
    model: '',
    trim: '',
    engine: '',
    vin: '',
    currentOdometer: '',
    tankSizeLitres: '',
    units: 'km',
    fuelUnits: 'litres',
    currency: 'CAD',
  };
}

export function ep3QuickStartForm(currentOdometer = 314000): VehicleForm {
  return {
    nickname: 'Civic SiR',
    year: 2002,
    make: 'Honda',
    model: 'Civic',
    trim: 'SiR (EP3)',
    engine: '2.0L DOHC i-VTEC (K20A3)',
    vin: '',
    currentOdometer,
    tankSizeLitres: 50,
    units: 'km',
    fuelUnits: 'litres',
    currency: 'CAD',
  };
}

export function vehicleToForm(v: Vehicle): VehicleForm {
  return {
    nickname: v.nickname,
    year: v.year,
    make: v.make,
    model: v.model,
    trim: v.trim ?? '',
    engine: v.engine ?? '',
    vin: v.vin ?? '',
    currentOdometer: v.currentOdometer,
    tankSizeLitres: v.tankSizeLitres ?? '',
    units: v.units ?? 'km',
    fuelUnits: v.fuelUnits ?? 'litres',
    currency: v.currency ?? 'CAD',
  };
}

export function formToVehicleData(form: VehicleForm): Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'> {
  const odo = Number(form.currentOdometer);
  return {
    nickname: form.nickname.trim(),
    year: Number(form.year),
    make: form.make.trim(),
    model: form.model.trim(),
    trim: form.trim.trim() || undefined,
    engine: form.engine.trim() || undefined,
    vin: form.vin.trim() || undefined,
    currentOdometer: odo,
    manualOdometer: odo,
    tankSizeLitres: form.tankSizeLitres !== '' ? Number(form.tankSizeLitres) : undefined,
    currency: form.currency,
    units: form.units,
    fuelUnits: form.fuelUnits,
  };
}

export function validateVehicleForm(form: VehicleForm): Partial<Record<keyof VehicleForm, string>> {
  const errs: Partial<Record<keyof VehicleForm, string>> = {};
  if (!form.nickname.trim()) errs.nickname = 'Required';
  if (!form.year || Number(form.year) < 1900 || Number(form.year) > new Date().getFullYear() + 2) {
    errs.year = 'Enter a valid year';
  }
  if (!form.make.trim()) errs.make = 'Required';
  if (!form.model.trim()) errs.model = 'Required';
  if (form.currentOdometer === '' || Number(form.currentOdometer) < 0) {
    errs.currentOdometer = 'Required';
  }
  return errs;
}
