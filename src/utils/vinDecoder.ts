export interface DecodedVin {
  make: string;
  model: string;
  year: number;
  trim?: string;
  engine?: string;
}

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_FIELD_LEN = 80;

// Module-level cache — prevents duplicate network requests for the same VIN
const vinCache = new Map<string, DecodedVin | null>();

function cleanField(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, MAX_FIELD_LEN) : undefined;
}

export async function decodeVin(vin: string): Promise<DecodedVin | null> {
  const normalized = vin.trim().toUpperCase();
  if (!VIN_RE.test(normalized)) return null;
  if (vinCache.has(normalized)) return vinCache.get(normalized) ?? null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(normalized)}?format=json`,
      { signal: controller.signal },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { Results?: Record<string, string>[] };
    const r = json?.Results?.[0];
    if (!r) return null;

    const make = cleanField(r.Make);
    const model = cleanField(r.Model);
    const year = Number(r.ModelYear?.trim());
    const maxYear = new Date().getFullYear() + 2;
    if (!make || !model || !Number.isInteger(year) || year < 1900 || year > maxYear) {
      return null;
    }

    const trim = cleanField(r.Series);

    const displacement = parseFloat(r.DisplacementL ?? '');
    const cylindersRaw = cleanField(r.EngineCylinders);
    const cylinders = cylindersRaw && /^\d{1,2}$/.test(cylindersRaw) ? cylindersRaw : undefined;
    let engine: string | undefined;
    if ((Number.isFinite(displacement) && displacement > 0 && displacement < 30) || cylinders) {
      const parts: string[] = [];
      if (Number.isFinite(displacement) && displacement > 0 && displacement < 30) {
        parts.push(`${displacement.toFixed(1)}L`);
      }
      if (cylinders) parts.push(`${cylinders}-cyl`);
      engine = parts.join(' ') || undefined;
    }

    const result: DecodedVin = { make, model, year, trim, engine };
    vinCache.set(normalized, result);
    return result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
