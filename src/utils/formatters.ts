import { format, formatDistanceToNow, isValid } from 'date-fns';
import type { Vehicle } from '../models';

export const KM_TO_MI = 0.621371;
export const L_TO_GAL = 0.264172;
export const GAL_TO_L = 3.78541;
export const L100KM_TO_MPG_FACTOR = 235.215;

export function formatCurrency(amount: number, currency: Vehicle['currency'] | string = 'CAD'): string {
  const locale = currency === 'USD' ? 'en-US' : 'en-CA';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatOdometer(km: number, units: Vehicle['units'] = 'km'): string {
  const val = units === 'miles' ? km * KM_TO_MI : km;
  const suffix = units === 'miles' ? 'mi' : 'km';
  return `${new Intl.NumberFormat('en-CA').format(Math.round(val))} ${suffix}`;
}

export function formatDistance(km: number | undefined | null, units: Vehicle['units'] = 'km'): string {
  if (km == null) return '—';
  return formatOdometer(km, units);
}

export function formatKm(km: number | undefined | null): string {
  if (km == null) return '—';
  return `${new Intl.NumberFormat('en-CA').format(Math.round(km))} km`;
}

export function formatDate(date: Date | string | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (!isValid(d)) return '—';
  return format(d, 'MMM d, yyyy');
}

export function formatDateShort(date: Date | string | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (!isValid(d)) return '—';
  return format(d, 'MMM d');
}

export function formatMonthLabel(key: string): string {
  const [year, month] = key.split('-');
  const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
  return format(d, 'MMM yy');
}

export function formatMonthLong(key: string): string {
  const [year, month] = key.split('-');
  return format(new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1), 'MMMM yyyy');
}

export function formatRelativeDate(date: Date | string | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (!isValid(d)) return '—';
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatFuelVolume(litres: number, fuelUnits: Vehicle['fuelUnits'] = 'litres'): string {
  if (fuelUnits === 'gallons') {
    return `${(litres * L_TO_GAL).toFixed(2)} gal`;
  }
  return `${litres.toFixed(1)} L`;
}

export function formatLitres(value: number): string {
  return formatFuelVolume(value, 'litres');
}

export function toDisplayEconomy(
  lPer100km: number,
  units: Vehicle['units'] = 'km',
  fuelUnits: Vehicle['fuelUnits'] = 'litres',
): number {
  if (units === 'miles' && fuelUnits === 'gallons') {
    return L100KM_TO_MPG_FACTOR / lPer100km;
  }
  return lPer100km;
}

export function economyUnitLabel(
  units: Vehicle['units'] = 'km',
  fuelUnits: Vehicle['fuelUnits'] = 'litres',
): string {
  return units === 'miles' && fuelUnits === 'gallons' ? 'MPG' : 'L/100km';
}

export function formatEconomy(
  lPer100km: number | undefined | null,
  units: Vehicle['units'] = 'km',
  fuelUnits: Vehicle['fuelUnits'] = 'litres',
): string {
  if (lPer100km == null || !Number.isFinite(lPer100km) || lPer100km <= 0) return '—';
  const val = toDisplayEconomy(lPer100km, units, fuelUnits);
  const unit = economyUnitLabel(units, fuelUnits);
  return `${val.toFixed(1)} ${unit}`;
}

export function formatLPer100km(value: number | undefined | null): string {
  return formatEconomy(value, 'km', 'litres');
}

export function formatKmPerL(value: number | undefined | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1)} km/L`;
}

export function formatFuelPrice(
  pricePerLitre: number | undefined | null,
  fuelUnits: Vehicle['fuelUnits'] = 'litres',
  currency: Vehicle['currency'] | string = 'CAD',
): string {
  if (pricePerLitre == null || !Number.isFinite(pricePerLitre)) return '—';
  const sym = currency === 'USD' ? '$' : '$';
  if (fuelUnits === 'gallons') {
    return `${sym}${(pricePerLitre * GAL_TO_L).toFixed(3)}/gal`;
  }
  return `${sym}${pricePerLitre.toFixed(3)}/L`;
}

export function formatPricePerLitre(value: number | undefined | null): string {
  return formatFuelPrice(value, 'litres', 'CAD');
}

export function formatInputDate(date: Date | string | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (!isValid(d)) return '';
  return format(d, 'yyyy-MM-dd');
}

/**
 * Parse a YYYY-MM-DD input string as local noon time.
 * Avoids the UTC-midnight off-by-one-day bug in Americas timezones and DST edges.
 */
export function parseLocalDate(input: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) {
    const parsed = new Date(input);
    return isValid(parsed) ? parsed : new Date();
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/**
 * Parse a YYYY-MM-DD form input back into a Date with sensible time:
 *  - If `fallback` is provided and the input string matches it, preserve the original time.
 *  - If the input is today, return `new Date()`.
 *  - Otherwise, parse as local noon so timezone offsets never shift the day.
 */
export function parseFormDate(input: string, fallback?: Date | string): Date {
  if (fallback != null && formatInputDate(fallback) === input) {
    return new Date(fallback);
  }
  if (input === formatInputDate(new Date())) {
    return new Date();
  }
  return parseLocalDate(input);
}

/**
 * Safely convert an entered odometer value (in vehicle display units) to stored km.
 */
export function displayOdoToKm(value: number, units: Vehicle['units'] = 'km'): number {
  return units === 'miles' ? Math.round(value / KM_TO_MI) : value;
}

export function kmToDisplayOdo(km: number, units: Vehicle['units'] = 'km'): number {
  return units === 'miles' ? Math.round(km * KM_TO_MI) : km;
}

export function displayVolumeToLitres(value: number, fuelUnits: Vehicle['fuelUnits'] = 'litres'): number {
  return fuelUnits === 'gallons' ? value * GAL_TO_L : value;
}

export function litresToDisplayVolume(litres: number, fuelUnits: Vehicle['fuelUnits'] = 'litres'): number {
  return fuelUnits === 'gallons' ? Number((litres * L_TO_GAL).toFixed(2)) : litres;
}
