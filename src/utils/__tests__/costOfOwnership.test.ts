import { describe, expect, it } from 'vitest';
import type { FuelRecord, MaintenanceRecord } from '../../models';
import { calculateCostBreakdown } from '../costOfOwnership';

describe('costOfOwnership', () => {
  it('excludes mod expenses from operating cost/km and works with maintenance-only logs', () => {
    const maint: MaintenanceRecord[] = [
      {
        id: 'm1',
        vehicleId: 'ep3',
        category: 'oil-change',
        expenseType: 'maintenance',
        title: 'Oil',
        date: new Date('2026-01-01'),
        odometer: 310_000,
        laborCost: 0,
        partsCost: 60,
        tax: 0,
        totalCost: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'm2',
        vehicleId: 'ep3',
        category: 'other',
        expenseType: 'mod',
        title: 'Exhaust',
        date: new Date('2026-02-01'),
        odometer: 311_000,
        laborCost: 0,
        partsCost: 500,
        tax: 0,
        totalCost: 500,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const fuel: FuelRecord[] = [];
    const res = calculateCostBreakdown(maint, fuel, 311_000);
    expect(res.modsTotal).toBe(500);
    expect(res.maintenanceTotal).toBe(60);
    expect(res.kmDriven).toBe(1000);
    expect(res.operatingCostPerKm).toBeCloseTo(0.06, 4);
  });
});
