import type { Vehicle } from '../models';

export interface Recall {
  campaignNumber: string;
  manufacturer: string;
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  parkIt: boolean;
  parkOutside: boolean;
  reportReceivedDate: string;
}

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ENDPOINT = 'https://api.nhtsa.gov/recalls/recallsByVehicle';

interface CacheEntry {
  recalls: Recall[];
  fetchedAt: number;
}

function cacheKey(year: number, make: string, model: string): string {
  return `mototrack-recalls-cache:${year}:${make.toUpperCase()}:${model.toUpperCase()}`;
}

function readCache(year: number, make: string, model: string): Recall[] | null {
  try {
    const raw = localStorage.getItem(cacheKey(year, make, model));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    return parsed.recalls;
  } catch {
    return null;
  }
}

function writeCache(year: number, make: string, model: string, recalls: Recall[]): void {
  try {
    const entry: CacheEntry = { recalls, fetchedAt: Date.now() };
    localStorage.setItem(cacheKey(year, make, model), JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

/** Parse NHTSA `DD/MM/YYYY` or ISO dates into sortable timestamps. */
export function parseRecallDate(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    return new Date(year, month - 1, day).getTime();
  }
  const ts = new Date(trimmed).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function formatRecallDate(raw: string | undefined): string {
  const ts = parseRecallDate(raw);
  if (!ts) return '';
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

function firstWordModel(model: string): string {
  return model.split(/[\s(]/)[0];
}

async function queryNhtsa(year: number, make: string, model: string): Promise<Recall[]> {
  const url = `${ENDPOINT}?make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${year}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as { results?: NhtsaRaw[] };
  return (json.results ?? []).map(normalize);
}

interface NhtsaRaw {
  Manufacturer?: string;
  NHTSACampaignNumber?: string;
  parkIt?: boolean | string;
  parkOutSide?: boolean | string;
  Component?: string;
  Summary?: string;
  Consequence?: string;
  Remedy?: string;
  ReportReceivedDate?: string;
}

function normalize(r: NhtsaRaw): Recall {
  return {
    campaignNumber: r.NHTSACampaignNumber ?? '',
    manufacturer: r.Manufacturer ?? '',
    component: r.Component ?? 'Unknown',
    summary: r.Summary ?? '',
    consequence: r.Consequence ?? '',
    remedy: r.Remedy ?? '',
    parkIt: r.parkIt === true || r.parkIt === 'Yes',
    parkOutside: r.parkOutSide === true || r.parkOutSide === 'Yes',
    reportReceivedDate: r.ReportReceivedDate ?? '',
  };
}

function dedupe(recalls: Recall[]): Recall[] {
  const seen = new Set<string>();
  const out: Recall[] = [];
  for (const r of recalls) {
    if (!r.campaignNumber || seen.has(r.campaignNumber)) continue;
    seen.add(r.campaignNumber);
    out.push(r);
  }
  return out.sort((a, b) => {
    if (a.parkIt !== b.parkIt) return a.parkIt ? -1 : 1;
    return parseRecallDate(b.reportReceivedDate) - parseRecallDate(a.reportReceivedDate);
  });
}

export async function fetchRecalls(vehicle: Vehicle): Promise<Recall[]> {
  if (!vehicle.make || !vehicle.model || !vehicle.year) return [];

  const cached = readCache(vehicle.year, vehicle.make, vehicle.model);
  if (cached) return cached;

  try {
    const fullModel = vehicle.model.trim();
    const firstWord = firstWordModel(fullModel);

    const queries =
      firstWord !== fullModel
        ? [
            queryNhtsa(vehicle.year, vehicle.make, fullModel),
            queryNhtsa(vehicle.year, vehicle.make, firstWord),
          ]
        : [queryNhtsa(vehicle.year, vehicle.make, fullModel)];

    const results = await Promise.all(queries);
    const merged = dedupe(results.flat());
    writeCache(vehicle.year, vehicle.make, vehicle.model, merged);
    return merged;
  } catch {
    return [];
  }
}

export function nhtsaCampaignUrl(campaignNumber: string): string {
  return `https://www.nhtsa.gov/recalls?nhtsaId=${encodeURIComponent(campaignNumber)}`;
}
