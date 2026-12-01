CREATE TABLE IF NOT EXISTS document_history (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  actor_user_id TEXT,
  change_reason TEXT,
  snapshot_json TEXT NOT NULL CHECK (json_valid(snapshot_json)),
  captured_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_document_history_document
  ON document_history(document_id, captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_document_history_actor
  ON document_history(actor_user_id, captured_at DESC);
