import type { MaintenanceRecord, FuelRecord } from '../models';

export interface CostBreakdown {
  operatingCostPerKm: number | null;
  fuelCostPerKm: number | null;
  maintenanceCostPerKm: number | null;
  kmDriven: number;
  maintenanceTotal: number;
  fuelTotal: number;
  modsTotal: number;
}

const MIN_TRACKED_KM = 50;

export function isModRecord(r: MaintenanceRecord): boolean {
  return r.expenseType === 'mod';
}

export function calculateCostBreakdown(
  maintenanceRecords: MaintenanceRecord[],
  fuelRecords: FuelRecord[],
  currentOdometer: number,
): CostBreakdown {
  const modsTotal = maintenanceRecords
    .filter(isModRecord)
    .reduce((s, r) => s + r.totalCost, 0);
  const operatingMaint = maintenanceRecords.filter((r) => !isModRecord(r));
  const maintenanceTotal = operatingMaint.reduce((s, r) => s + r.totalCost, 0);
  const fuelTotal = fuelRecords.reduce((s, r) => s + r.totalCost, 0);

  const odos: number[] = [];
  for (const r of fuelRecords) {
    if (r.odometer > 0) odos.push(r.odometer);
  }
  for (const r of maintenanceRecords) {
    if (r.odometer > 0) odos.push(r.odometer);
  }

  if (odos.length < 2) {
    return {
      operatingCostPerKm: null,
      fuelCostPerKm: null,
      maintenanceCostPerKm: null,
      kmDriven: 0,
      maintenanceTotal,
      fuelTotal,
      modsTotal,
    };
  }

  const minOdo = Math.min(...odos);
  const maxOdo = Math.max(currentOdometer || 0, ...odos);
  const kmDriven = maxOdo - minOdo;

  if (kmDriven < MIN_TRACKED_KM) {
    return {
      operatingCostPerKm: null,
      fuelCostPerKm: null,
      maintenanceCostPerKm: null,
      kmDriven,
      maintenanceTotal,
      fuelTotal,
      modsTotal,
    };
  }

  // Only count maintenance & fuel records within the tracked odometer span [minOdo, maxOdo]
  const inWindowMaint = operatingMaint
    .filter((r) => r.odometer >= minOdo && r.odometer <= maxOdo)
    .reduce((s, r) => s + r.totalCost, 0);
  const inWindowFuel = fuelRecords
    .filter((r) => r.odometer >= minOdo && r.odometer <= maxOdo)
    .reduce((s, r) => s + r.totalCost, 0);

  const fuelOdos = fuelRecords.filter((r) => r.odometer > 0).map((r) => r.odometer);
  const fuelSpan = fuelOdos.length >= 2 ? Math.max(...fuelOdos) - Math.min(...fuelOdos) : 0;
  const fuelCostPerKm = fuelSpan >= MIN_TRACKED_KM ? fuelTotal / fuelSpan : null;

  return {
    operatingCostPerKm: (inWindowMaint + inWindowFuel) / kmDriven,
    fuelCostPerKm,
    maintenanceCostPerKm: inWindowMaint / kmDriven,
    kmDriven,
    maintenanceTotal,
    fuelTotal,
    modsTotal,
  };
}

export function calculateCostPerKm(
  maintenanceRecords: MaintenanceRecord[],
  fuelRecords: FuelRecord[],
  currentOdometer: number,
): number | null {
  return calculateCostBreakdown(maintenanceRecords, fuelRecords, currentOdometer).operatingCostPerKm;
}
