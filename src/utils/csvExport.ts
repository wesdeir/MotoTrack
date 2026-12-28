import type { FuelRecord, MaintenanceRecord, Vehicle } from '../models';
import { CATEGORY_LABELS } from '../models';
import { formatInputDate } from './formatters';

/** Neutralize spreadsheet formula injection (matches ep3-s2k-dash security guardrail). */
export function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function downloadCsv(fileName: string, rows: unknown[][]): void {
  const content = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5_000);
}

export function exportMaintenanceCsv(vehicle: Vehicle, records: MaintenanceRecord[]): void {
  const sorted = [...records].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  const header = [
    'Date',
    'Odometer (km)',
    'Category',
    'Expense Type',
    'Title',
    'Shop',
    'Labor Cost',
    'Parts Cost',
    'Tax',
    'Total Cost',
    'Currency',
    'Parts',
    'Notes',
  ];
  const rows: unknown[][] = [
    header,
    ...sorted.map((r) => [
      formatInputDate(r.date),
      r.odometer,
      CATEGORY_LABELS[r.category],
      r.expenseType ?? 'maintenance',
      r.title,
      r.shop ?? '',
      r.laborCost.toFixed(2),
      r.partsCost.toFixed(2),
      r.tax.toFixed(2),
      r.totalCost.toFixed(2),
      vehicle.currency,
      (r.parts ?? [])
        .map((p) => (p.partNumber ? `${p.name} (${p.partNumber}) $${p.cost.toFixed(2)}` : `${p.name} $${p.cost.toFixed(2)}`))
        .join('; '),
      r.notes ?? '',
    ]),
  ];
  const slug = `${vehicle.year}-${vehicle.make}-${vehicle.model}`.toLowerCase().replace(/\s+/g, '-');
  downloadCsv(`${slug}-maintenance.csv`, rows);
}

export function exportFuelCsv(vehicle: Vehicle, records: FuelRecord[]): void {
  const sorted = [...records].sort(
    (a, b) => a.odometer - b.odometer || new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  const header = [
    'Date',
    'Odometer (km)',
    'Litres',
    'Total Cost',
    'Price/L',
    'Currency',
    'Grade',
    'Full Tank',
    'Missed Previous',
    'Distance (km)',
    'L/100km',
    'Cost/km',
    'Notes',
  ];
  const rows: unknown[][] = [
    header,
    ...sorted.map((r) => [
      formatInputDate(r.date),
      r.odometer,
      r.litres.toFixed(2),
      r.totalCost.toFixed(2),
      r.pricePerLitre != null ? r.pricePerLitre.toFixed(3) : '',
      vehicle.currency,
      r.fuelGrade ?? '',
      r.fullTank ? 'Yes' : 'No',
      r.missedPreviousFill ? 'Yes' : 'No',
      r.kmTravelled ?? '',
      r.lPer100km != null ? r.lPer100km.toFixed(2) : '',
      r.costPerKm != null ? r.costPerKm.toFixed(3) : '',
      r.notes ?? '',
    ]),
  ];
  const slug = `${vehicle.year}-${vehicle.make}-${vehicle.model}`.toLowerCase().replace(/\s+/g, '-');
  downloadCsv(`${slug}-fuel.csv`, rows);
}
