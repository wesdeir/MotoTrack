const ALLOWED_TABLES = new Set([
  'vehicles',
  'maintenanceRecords',
  'fuelRecords',
  'reminders',
  'documents',
  'tireSets',
  'recallAcks',
] as const);

type SyncTableName =
  | 'vehicles'
  | 'maintenanceRecords'
  | 'fuelRecords'
  | 'reminders'
  | 'documents'
  | 'tireSets'
  | 'recallAcks';

interface SyncRow {
  id: string;
  updatedAt?: string;
  deletedAt?: string | null;
  [key: string]: unknown;
}

interface SyncRequest {
  deviceId: string;
  since: string | null;
  changes: Partial<Record<SyncTableName, SyncRow[]>>;
}

interface StoredRow {
  table_name: string;
  id: string;
  payload_json: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Env {
  DB: D1Database;
  RECEIPTS?: R2Bucket;
  SYNC_KEY: string;
  ALLOWED_ORIGINS: string;
}

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] ?? '';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

async function timingSafeEquals(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  if (!env.SYNC_KEY) return false;
  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return false;
  const token = auth.slice(7).trim();
  if (!token) return false;
  return timingSafeEquals(token, env.SYNC_KEY);
}

function emptyChanges(): Record<SyncTableName, SyncRow[]> {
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (!(await isAuthorized(request, env))) {
      return jsonResponse({ error: 'Unauthorized' }, 401, cors);
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse(
        { ok: true, serverTime: new Date().toISOString(), r2: Boolean(env.RECEIPTS) },
        200,
        cors,
      );
    }

    if (url.pathname === '/api/sync' && request.method === 'POST') {
      try {
        const body = (await request.json()) as SyncRequest;
        const serverTime = new Date().toISOString();
        const statements: D1PreparedStatement[] = [];
        let upsertCount = 0;

        for (const [tableName, rows] of Object.entries(body.changes ?? {})) {
          if (!ALLOWED_TABLES.has(tableName as SyncTableName) || !Array.isArray(rows)) {
            continue;
          }
          for (const row of rows) {
            if (!row || typeof row.id !== 'string' || !row.id) continue;
            const updatedAt =
              typeof row.updatedAt === 'string' && !Number.isNaN(Date.parse(row.updatedAt))
                ? new Date(row.updatedAt).toISOString()
                : serverTime;
            const deletedAt =
              typeof row.deletedAt === 'string' && !Number.isNaN(Date.parse(row.deletedAt))
                ? new Date(row.deletedAt).toISOString()
                : null;

            statements.push(
              env.DB.prepare(
                `INSERT INTO sync_records (table_name, id, payload_json, updated_at, deleted_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(table_name, id) DO UPDATE SET
                   payload_json = excluded.payload_json,
                   updated_at = excluded.updated_at,
                   deleted_at = excluded.deleted_at
                 WHERE excluded.updated_at >= sync_records.updated_at`,
              ).bind(tableName, row.id, JSON.stringify({ ...row, updatedAt, deletedAt: deletedAt ?? undefined }), updatedAt, deletedAt),
            );
            upsertCount++;
          }
        }

        if (statements.length > 0) {
          await env.DB.batch(statements);
        }

        const sinceIso =
          body.since && !Number.isNaN(Date.parse(body.since))
            ? new Date(body.since).toISOString()
            : null;

        const queryRes = sinceIso
          ? await env.DB.prepare(
              'SELECT table_name, id, payload_json, updated_at, deleted_at FROM sync_records WHERE updated_at > ?1',
            )
              .bind(sinceIso)
              .all<StoredRow>()
          : await env.DB.prepare(
              'SELECT table_name, id, payload_json, updated_at, deleted_at FROM sync_records',
            ).all<StoredRow>();

        const changes = emptyChanges();
        for (const r of queryRes.results ?? []) {
          if (!ALLOWED_TABLES.has(r.table_name as SyncTableName)) continue;
          changes[r.table_name as SyncTableName].push(JSON.parse(r.payload_json) as SyncRow);
        }

        console.log(
          JSON.stringify({
            event: 'sync_ok',
            deviceId: body.deviceId ?? 'unknown',
            upserted: upsertCount,
            returned: queryRes.results?.length ?? 0,
          }),
        );

        return jsonResponse({ serverTime, changes }, 200, cors);
      } catch (err) {
        console.error(
          JSON.stringify({
            event: 'sync_error',
            message: err instanceof Error ? err.message : 'Unknown error',
          }),
        );
        return jsonResponse({ error: 'Sync failed' }, 500, cors);
      }
    }

    if (url.pathname.startsWith('/api/blobs/') && env.RECEIPTS) {
      const hash = url.pathname.slice('/api/blobs/'.length);
      if (!/^[a-f0-9]{16,128}$/i.test(hash)) {
        return jsonResponse({ error: 'Invalid blob hash' }, 400, cors);
      }
      if (request.method === 'PUT') {
        await env.RECEIPTS.put(hash, request.body, {
          httpMetadata: {
            contentType: request.headers.get('Content-Type') ?? 'application/octet-stream',
          },
        });
        return jsonResponse({ ok: true, hash }, 200, cors);
      }
      if (request.method === 'GET') {
        const obj = await env.RECEIPTS.get(hash);
        if (!obj) return jsonResponse({ error: 'Not found' }, 404, cors);
        const headers = new Headers(cors);
        obj.writeHttpMetadata(headers);
        return new Response(obj.body, { status: 200, headers });
      }
    }

    return jsonResponse({ error: 'Not found' }, 404, cors);
  },
} satisfies ExportedHandler<Env>;
