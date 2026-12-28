import { db } from '../db/database';

export const SYNC_TABLES = [
  'vehicles',
  'maintenanceRecords',
  'fuelRecords',
  'reminders',
  'documents',
  'tireSets',
  'recallAcks',
] as const;

export type SyncTableName = (typeof SYNC_TABLES)[number];

export interface SyncConfig {
  endpointUrl: string;
  syncKey: string;
  deviceId: string;
  lastSyncedAt: string | null;
}

export interface SyncPayload {
  deviceId: string;
  since: string | null;
  changes: Record<SyncTableName, Record<string, unknown>[]>;
}

export interface SyncResponse {
  serverTime: string;
  changes: Record<SyncTableName, Record<string, unknown>[]>;
}

const CONFIG_KEY = 'mototrack_sync_config';

export function getOrCreateDeviceId(): string {
  const key = 'mototrack_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    if (!parsed.endpointUrl || !parsed.syncKey) return null;
    return {
      endpointUrl: parsed.endpointUrl.replace(/\/+$/, ''),
      syncKey: parsed.syncKey,
      deviceId: parsed.deviceId || getOrCreateDeviceId(),
      lastSyncedAt: parsed.lastSyncedAt ?? null,
    };
  } catch {
    return null;
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  try {
    localStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({
        ...config,
        endpointUrl: config.endpointUrl.replace(/\/+$/, ''),
      }),
    );
  } catch {
    // noop
  }
}

export function clearSyncConfig(): void {
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    // noop
  }
}

export function buildPairingLink(config: Pick<SyncConfig, 'endpointUrl' | 'syncKey'>): string {
  const origin = window.location.origin;
  const basePath = window.location.pathname;
  const params = new URLSearchParams({
    syncUrl: config.endpointUrl.replace(/\/+$/, ''),
    syncKey: config.syncKey,
  });
  return `${origin}${basePath}#/settings?${params.toString()}`;
}

export function reviveIsoDates<T>(obj: T): T {
  if (obj == null) return obj;
  if (typeof obj === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(obj)) {
    return new Date(obj) as unknown as T;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => reviveIsoDates(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = reviveIsoDates(v);
    }
    return out as T;
  }
  return obj;
}

function getTimeMs(value: unknown): number {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const ts = new Date(String(value)).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

/**
 * Pure Last-Write-Wins (LWW) record merge helper.
 * Compares `updatedAt` timestamps; honors `deletedAt` tombstones deterministically.
 */
export function mergeRecordsLWW<T extends { id: string; updatedAt?: Date | string; deletedAt?: Date | string }>(
  localRows: T[],
  remoteRows: T[],
): { toUpsertLocal: T[]; merged: T[] } {
  const map = new Map<string, T>();
  const toUpsertLocal: T[] = [];

  for (const row of localRows) {
    map.set(row.id, row);
  }

  for (const remote of remoteRows) {
    const revived = reviveIsoDates(remote);
    const local = map.get(revived.id);
    if (!local) {
      map.set(revived.id, revived);
      toUpsertLocal.push(revived);
      continue;
    }
    const localT = getTimeMs(local.updatedAt);
    const remoteT = getTimeMs(revived.updatedAt);
    if (remoteT > localT) {
      map.set(revived.id, revived);
      toUpsertLocal.push(revived);
    } else if (remoteT === localT && revived.deletedAt && !local.deletedAt) {
      // Deterministic tie-break: tombstone wins on exact same timestamp
      map.set(revived.id, revived);
      toUpsertLocal.push(revived);
    }
  }

  return { toUpsertLocal, merged: Array.from(map.values()) };
}

function emptyChanges(): Record<SyncTableName, Record<string, unknown>[]> {
  return {
    vehicles: [],
    maintenanceRecords: [],
    fuelRecords: [],
    reminders: [],
    documents: [],
    tireSets: [],
    recallAcks: [],
  };
}

function getDexieTable(name: SyncTableName) {
  switch (name) {
    case 'vehicles':
      return db.vehicles;
    case 'maintenanceRecords':
      return db.maintenanceRecords;
    case 'fuelRecords':
      return db.fuelRecords;
    case 'reminders':
      return db.reminders;
    case 'documents':
      return db.documents;
    case 'tireSets':
      return db.tireSets;
    case 'recallAcks':
      return db.recallAcks;
  }
}

export async function testSyncConnection(endpointUrl: string, syncKey: string): Promise<{ ok: boolean; error?: string }> {
  const cleanUrl = endpointUrl.trim().replace(/\/+$/, '');
  if (!cleanUrl.startsWith('https://') && !cleanUrl.startsWith('http://localhost')) {
    return { ok: false, error: 'Sync URL must start with https://' };
  }
  try {
    const res = await fetch(`${cleanUrl}/api/health`, {
      headers: { Authorization: `Bearer ${syncKey.trim()}` },
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'Invalid Sync Key' };
    }
    if (!res.ok) {
      return { ok: false, error: `Server returned HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function runSync(config: SyncConfig): Promise<{ serverTime: string; pulledCount: number; pushedCount: number }> {
  const sinceMs = config.lastSyncedAt ? new Date(config.lastSyncedAt).getTime() : 0;
  const changes = emptyChanges();
  let pushedCount = 0;

  for (const tableName of SYNC_TABLES) {
    const all = await getDexieTable(tableName).toArray();
    const dirty = sinceMs > 0
      ? all.filter((row) => getTimeMs((row as { updatedAt?: Date | string }).updatedAt) > sinceMs)
      : all;
    changes[tableName] = dirty as unknown as Record<string, unknown>[];
    pushedCount += dirty.length;
  }

  const payload: SyncPayload = {
    deviceId: config.deviceId,
    since: config.lastSyncedAt,
    changes,
  };

  const res = await fetch(`${config.endpointUrl.replace(/\/+$/, '')}/api/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.syncKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(
      res.status === 401 || res.status === 403
        ? 'Unauthorized — check Sync Key'
        : `Sync failed (HTTP ${res.status})`,
    );
  }

  const data = (await res.json()) as SyncResponse;
  let pulledCount = 0;

  await db.transaction(
    'rw',
    [
      db.vehicles,
      db.maintenanceRecords,
      db.fuelRecords,
      db.reminders,
      db.documents,
      db.tireSets,
      db.recallAcks,
    ],
    async () => {
      for (const tableName of SYNC_TABLES) {
        const remoteRows = (data.changes?.[tableName] ?? []) as Array<{
          id: string;
          updatedAt?: Date | string;
          deletedAt?: Date | string;
        }>;
        if (remoteRows.length === 0) continue;
        const table = getDexieTable(tableName);
        const localRows = (await table.toArray()) as Array<{
          id: string;
          updatedAt?: Date | string;
          deletedAt?: Date | string;
        }>;
        const { toUpsertLocal } = mergeRecordsLWW(localRows, remoteRows);
        if (toUpsertLocal.length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (table as any).bulkPut(toUpsertLocal);
          pulledCount += toUpsertLocal.length;
        }
      }
    },
  );

  saveSyncConfig({ ...config, lastSyncedAt: data.serverTime });
  return { serverTime: data.serverTime, pulledCount, pushedCount };
}
