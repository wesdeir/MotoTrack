CREATE TABLE IF NOT EXISTS sync_records (
  table_name TEXT NOT NULL,
  id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  PRIMARY KEY (table_name, id)
);

CREATE INDEX IF NOT EXISTS idx_sync_updated ON sync_records(updated_at);
