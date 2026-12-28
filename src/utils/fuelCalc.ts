import type { FuelRecord, MaintenanceRecord } from '../models';

/** Fill-ups >= this multiple of the trailing-5 average are flagged as anomalous. */
const ECONOMY_ANOMALY_THRESHOLD = 1.15;

/**
 * Add computed km/economy fields to a list of raw fuel records.
 *
 * Sorted by odometer (with date as secondary tiebreaker) — odometer is the
 * monotonic ground truth on the vehicle.
 *
 * Full-tank-anchored method:
 *  - Economy is only computed between two full-tank fill-ups with no
 *    `missedPreviousFill` record in between.
 *  - Partial fills accumulate both their litres and cost into the next full-tank
 *    interval so `lPer100km`, `intervalLitres`, `intervalCost`, and `costPerKm`
 *    are all accurate.
 */
export function enrichFuelRecords(records: FuelRecord[]): FuelRecord[] {
  if (records.length === 0) return [];

  const sorted = [...records].sort((a, b) => {
    if (a.odometer !== b.odometer) return a.odometer - b.odometer;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  const enriched: FuelRecord[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const record: FuelRecord = {
      ...sorted[i],
      kmTravelled: undefined,
      lPer100km: undefined,
      kmPerL: undefined,
      costPerKm: undefined,
      intervalLitres: undefined,
      intervalCost: undefined,
    };

    // Ensure pricePerLitre is populated
    if (!record.pricePerLitre && record.litres > 0) {
      record.pricePerLitre = record.totalCost / record.litres;
    }

    if (i === 0 || record.missedPreviousFill) {
      enriched.push(record);
      continue;
    }

    // Simple km travelled from previous record
    const prev = sorted[i - 1];
    const kmFromPrev = record.odometer - prev.odometer;
    if (kmFromPrev > 0) {
      record.kmTravelled = kmFromPrev;
    }

    // Economy only valid between two full-tank fill-ups with no gap in between
    if (record.fullTank) {
      let prevFullIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (sorted[j].fullTank) {
          prevFullIdx = j;
          break;
        }
        // If an intermediate partial fill had a missed previous fill, chain is broken
        if (sorted[j].missedPreviousFill) {
          break;
        }
      }

      if (prevFullIdx >= 0) {
        const prevFull = sorted[prevFullIdx];
        const km = record.odometer - prevFull.odometer;
        let litresTotal = 0;
        let costTotal = 0;
        for (let k = prevFullIdx + 1; k <= i; k++) {
          litresTotal += sorted[k].litres;
          costTotal += sorted[k].totalCost;
        }

        if (km > 0 && litresTotal > 0) {
          record.kmTravelled = km;
          record.intervalLitres = litresTotal;
          record.intervalCost = costTotal;
          record.lPer100km = (litresTotal / km) * 100;
          record.kmPerL = km / litresTotal;
          record.costPerKm = costTotal / km;
        }
      }
    }

    enriched.push(record);
  }

  // Return newest-first for display
  return enriched.reverse();
}

/**
 * Distance-weighted average fuel economy across valid full-tank intervals.
 * Formula: (sum of interval litres / sum of interval km) * 100.
 */
export function calculateAverageFuelEconomy(records: FuelRecord[]): number | null {
  let totalLitres = 0;
  let totalKm = 0;

  for (const r of records) {
    if (r.lPer100km != null && r.lPer100km > 0 && r.kmTravelled != null && r.kmTravelled > 0) {
      const litres = r.intervalLitres ?? (r.lPer100km * r.kmTravelled) / 100;
      totalLitres += litres;
      totalKm += r.kmTravelled;
    }
  }

  if (totalKm <= 0 || totalLitres <= 0) return null;
  return (totalLitres / totalKm) * 100;
}

export function calculateTotalFuelSpend(records: FuelRecord[]): number {
  return records.reduce((sum, r) => sum + r.totalCost, 0);
}

function paceFromPoints(points: { t: number; odo: number }[]): number | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.t - b.t || a.odo - b.odo);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const days = (last.t - first.t) / (1000 * 60 * 60 * 24);
  const km = last.odo - first.odo;
  if (days < 1 || km <= 0) return null;
  return km / days;
}

/**
 * Estimates driving pace (km/day) from both fuel and maintenance odometer readings.
 * Prefers the trailing 180-day window so reminder ETAs reflect current driving;
 * falls back to all-time if fewer than 2 points exist in the last 180 days.
 */
export function calculateAvgKmPerDay(
  fuelRecords: FuelRecord[],
  maintenanceRecords: MaintenanceRecord[] = [],
): number | null {
  const points: { t: number; odo: number }[] = [];
  for (const r of fuelRecords) {
    if (r.odometer > 0) points.push({ t: new Date(r.date).getTime(), odo: r.odometer });
  }
  for (const r of maintenanceRecords) {
    if (r.odometer > 0) points.push({ t: new Date(r.date).getTime(), odo: r.odometer });
  }
  if (points.length < 2) return null;

  const latestT = Math.max(...points.map((p) => p.t));
  const cutoff = latestT - 180 * 24 * 60 * 60 * 1000;
  const recent = points.filter((p) => p.t >= cutoff);

  const recentPace = paceFromPoints(recent);
  if (recentPace != null) return recentPace;
  return paceFromPoints(points);
}

export function getMonthlyFuelSpend(
  records: FuelRecord[],
): { month: string; spend: number }[] {
  const byMonth: Record<string, number> = {};
  for (const r of records) {
    const d = new Date(r.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    byMonth[key] = (byMonth[key] ?? 0) + r.totalCost;
  }
  return Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, spend]) => ({ month, spend }));
}

export function detectEconomyAnomalies(records: FuelRecord[]): Set<string> {
  const anomalies = new Set<string>();
  const valid = records
    .filter((r) => r.lPer100km != null && r.fullTank && !r.missedPreviousFill)
    .sort((a, b) => a.odometer - b.odometer || new Date(a.date).getTime() - new Date(b.date).getTime());

  for (let i = 1; i < valid.length; i++) {
    const trailing = valid.slice(Math.max(0, i - 5), i);
    if (trailing.length < 2) continue;
    const avg = trailing.reduce((s, r) => s + r.lPer100km!, 0) / trailing.length;
    if (valid[i].lPer100km! > avg * ECONOMY_ANOMALY_THRESHOLD) {
      anomalies.add(valid[i].id);
    }
  }

  return anomalies;
}

export function getFuelEconomyByMonth(
  records: FuelRecord[],
): { month: string; lPer100km: number }[] {
  const byMonth: Record<string, { litres: number; km: number }> = {};
  for (const r of records) {
    if (r.lPer100km == null || r.lPer100km <= 0 || r.kmTravelled == null || r.kmTravelled <= 0) continue;
    const d = new Date(r.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) byMonth[key] = { litres: 0, km: 0 };
    byMonth[key].litres += r.intervalLitres ?? (r.lPer100km * r.kmTravelled) / 100;
    byMonth[key].km += r.kmTravelled;
  }
  return Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { litres, km }]) => ({ month, lPer100km: (litres / km) * 100 }));
}

export function getFuelPriceTrend(
  records: FuelRecord[],
): { month: string; avgPricePerLitre: number }[] {
  const byMonth: Record<string, { litres: number; cost: number }> = {};
  for (const r of records) {
    if (r.litres <= 0 || r.totalCost <= 0) continue;
    const d = new Date(r.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) byMonth[key] = { litres: 0, cost: 0 };
    byMonth[key].litres += r.litres;
    byMonth[key].cost += r.totalCost;
  }
  return Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { litres, cost }]) => ({
      month,
      avgPricePerLitre: cost / litres,
    }));
}
