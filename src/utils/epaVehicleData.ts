/**
 * Client for EPA's FuelEconomy.gov public API. Looks up OEM fuel tank capacity
 * for a given year/make/model and caches confirmed responses in localStorage
 * for 30 days. Network / offline errors are NOT cached so the next online
 * attempt retries cleanly.
 */

const GAL_TO_L = 3.78541;
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MENU_URL = 'https://www.fueleconomy.gov/ws/rest/vehicle/menu/options';
const VEHICLE_URL = 'https://www.fueleconomy.gov/ws/rest/vehicle';

function cacheKey(year: number, make: string, model: string): string {
  return `mototrack-tank-size:${year}:${make.toUpperCase()}:${model.toUpperCase()}`;
}

interface CacheEntry {
  tankSizeLitres: number | null;
  fetchedAt: number;
}

function readCache(year: number, make: string, model: string): CacheEntry | null {
  try {
    const raw = localStorage.getItem(cacheKey(year, make, model));
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    if (Date.now() - entry.fetchedAt > CACHE_TTL_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function writeCache(year: number, make: string, model: string, tankSizeLitres: number | null): void {
  try {
    const entry: CacheEntry = { tankSizeLitres, fetchedAt: Date.now() };
    localStorage.setItem(cacheKey(year, make, model), JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

function parseXml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml');
}

function firstValueOfTag(doc: Document, tag: string): string | null {
  const el = doc.getElementsByTagName(tag)[0];
  return el?.textContent?.trim() ?? null;
}

async function findVehicleId(
  year: number,
  make: string,
  model: string,
): Promise<{ id: string | null; hadNetworkError: boolean }> {
  const variants = [model.trim()];
  const firstWord = model.trim().split(/[\s(]/)[0];
  if (firstWord && firstWord !== model.trim()) variants.push(firstWord);

  let hadNetworkError = false;
  for (const variant of variants) {
    try {
      const url = `${MENU_URL}?year=${year}&make=${encodeURIComponent(make)}&model=${encodeURIComponent(variant)}`;
      const res = await fetch(url);
      if (!res.ok) {
        hadNetworkError = true;
        continue;
      }
      const doc = parseXml(await res.text());
      const value = firstValueOfTag(doc, 'value');
      if (value) return { id: value, hadNetworkError: false };
    } catch {
      hadNetworkError = true;
    }
  }
  return { id: null, hadNetworkError };
}

async function fetchTankSizeGallons(
  vehicleId: string,
): Promise<{ gallons: number | null; hadNetworkError: boolean }> {
  try {
    const res = await fetch(`${VEHICLE_URL}/${encodeURIComponent(vehicleId)}`);
    if (!res.ok) return { gallons: null, hadNetworkError: true };
    const doc = parseXml(await res.text());
    const raw = firstValueOfTag(doc, 'tankSize1');
    if (!raw) return { gallons: null, hadNetworkError: false };
    const gal = parseFloat(raw);
    if (Number.isNaN(gal) || gal <= 0) return { gallons: null, hadNetworkError: false };
    return { gallons: gal, hadNetworkError: false };
  } catch {
    return { gallons: null, hadNetworkError: true };
  }
}

export async function lookupTankSizeLitres(
  year: number,
  make: string,
  model: string,
): Promise<number | null> {
  if (!year || !make || !model) return null;

  const cached = readCache(year, make, model);
  if (cached) return cached.tankSizeLitres;

  const menu = await findVehicleId(year, make, model);
  if (!menu.id) {
    if (!menu.hadNetworkError) {
      writeCache(year, make, model, null);
    }
    return null;
  }

  const tank = await fetchTankSizeGallons(menu.id);
  if (tank.gallons == null) {
    if (!tank.hadNetworkError) {
      writeCache(year, make, model, null);
    }
    return null;
  }

  const litres = Math.round(tank.gallons * GAL_TO_L * 10) / 10;
  writeCache(year, make, model, litres);
  return litres;
}
