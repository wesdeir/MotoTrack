import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatEconomy,
  formatFuelPrice,
  formatFuelVolume,
  formatOdometer,
  parseLocalDate,
} from '../formatters';

describe('formatters', () => {
  it('parseLocalDate keeps the exact calendar date without UTC off-by-one shift', () => {
    const d = parseLocalDate('2026-06-15');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(5);
    expect(d.getDate()).toBe(15);
    expect(d.getHours()).toBe(12);
  });

  it('formats distance, volume, economy, and price in metric and imperial', () => {
    expect(formatOdometer(314200, 'km')).toBe('314,200 km');
    expect(formatOdometer(100, 'miles')).toBe('62 mi');
    expect(formatFuelVolume(42.5, 'litres')).toBe('42.5 L');
    expect(formatFuelVolume(37.8541, 'gallons')).toBe('10.00 gal');
    expect(formatEconomy(8.4, 'km', 'litres')).toBe('8.4 L/100km');
    expect(formatEconomy(8.4, 'miles', 'gallons')).toBe('28.0 MPG');
    expect(formatFuelPrice(1.559, 'litres', 'CAD')).toBe('$1.559/L');
    expect(formatFuelPrice(1.0, 'gallons', 'USD')).toBe('$3.785/gal');
    expect(formatCurrency(65.5, 'CAD')).toContain('65.50');
  });
});
