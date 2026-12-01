CREATE TABLE IF NOT EXISTS document_relationships (
  id TEXT PRIMARY KEY,
  source_document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  target_document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL CHECK (
    relationship_type IN ('amends', 'amended_by', 'repeals', 'repealed_by', 'supersedes', 'superseded_by', 'corrects', 'related')
  ),
  notes TEXT,
  created_by TEXT REFERENCES team_members(user_id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (source_document_id != target_document_id),
  UNIQUE(source_document_id, target_document_id, relationship_type)
);

CREATE INDEX IF NOT EXISTS idx_document_relationships_source
  ON document_relationships(source_document_id);
CREATE INDEX IF NOT EXISTS idx_document_relationships_target
  ON document_relationships(target_document_id);
