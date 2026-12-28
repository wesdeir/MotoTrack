import { describe, expect, it } from 'vitest';
import type { FuelRecord } from '../../models';
import { calculateAverageFuelEconomy, enrichFuelRecords } from '../fuelCalc';

function makeFill(overrides: Partial<FuelRecord> & Pick<FuelRecord, 'id' | 'odometer' | 'litres' | 'totalCost' | 'date'>): FuelRecord {
  return {
    vehicleId: 'ep3',
    fullTank: true,
    createdAt: overrides.date,
    updatedAt: overrides.date,
    ...overrides,
  };
}

describe('fuelCalc', () => {
  it('sums partial fill litres AND cost into full-tank interval costPerKm', () => {
    const raw = [
      makeFill({ id: '1', date: new Date('2026-05-01'), odometer: 310_000, litres: 40, totalCost: 60, fullTank: true }),
      makeFill({ id: '2', date: new Date('2026-05-08'), odometer: 310_200, litres: 15, totalCost: 24, fullTank: false }),
      makeFill({ id: '3', date: new Date('2026-05-15'), odometer: 310_500, litres: 25, totalCost: 40, fullTank: true }),
    ];
    const enriched = enrichFuelRecords(raw);
    const last = enriched.find((r) => r.id === '3')!;
    expect(last.kmTravelled).toBe(500);
    expect(last.intervalLitres).toBeCloseTo(40, 2);
    expect(last.intervalCost).toBeCloseTo(64, 2);
    expect(last.lPer100km).toBeCloseTo(8.0, 2);
    expect(last.costPerKm).toBeCloseTo(64 / 500, 4);
  });

  it('breaks the economy chain when missedPreviousFill is true', () => {
    const raw = [
      makeFill({ id: '1', date: new Date('2026-05-01'), odometer: 310_000, litres: 40, totalCost: 60, fullTank: true }),
      makeFill({ id: '2', date: new Date('2026-05-15'), odometer: 311_000, litres: 42, totalCost: 63, fullTank: true, missedPreviousFill: true }),
      makeFill({ id: '3', date: new Date('2026-05-22'), odometer: 311_500, litres: 40, totalCost: 60, fullTank: true }),
    ];
    const enriched = enrichFuelRecords(raw);
    const gap = enriched.find((r) => r.id === '2')!;
    const after = enriched.find((r) => r.id === '3')!;
    expect(gap.lPer100km).toBeUndefined();
    expect(gap.kmTravelled).toBeUndefined();
    expect(after.kmTravelled).toBe(500);
    expect(after.lPer100km).toBeCloseTo(8.0, 2);
  });

  it('uses distance-weighted average economy across unequal trips', () => {
    const raw = [
      makeFill({ id: '1', date: new Date('2026-05-01'), odometer: 300_000, litres: 40, totalCost: 60, fullTank: true }),
      makeFill({ id: '2', date: new Date('2026-05-05'), odometer: 300_100, litres: 12, totalCost: 18, fullTank: true }), // 100km, 12 L/100km
      makeFill({ id: '3', date: new Date('2026-05-15'), odometer: 300_600, litres: 36, totalCost: 54, fullTank: true }), // 500km, 7.2 L/100km
    ];
    const enriched = enrichFuelRecords(raw);
    // Weighted: (12 + 36) / (100 + 500) * 100 = 8.0 (NOT unweighted mean 9.6)
    expect(calculateAverageFuelEconomy(enriched)).toBeCloseTo(8.0, 2);
  });
});
