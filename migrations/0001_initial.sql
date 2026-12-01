PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS source_records (
  id TEXT PRIMARY KEY,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('gazette', 'department_portal', 'manual_upload', 'other_official')),
  retrieved_at TEXT,
  checksum_sha256 TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected', 'needs_review')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  short_title TEXT,
  document_type TEXT NOT NULL
    CHECK (document_type IN ('act', 'rule', 'regulation', 'amendment', 'gazette_notification', 'circular', 'order', 'instruction', 'form', 'other')),
  jurisdiction TEXT NOT NULL DEFAULT 'Sikkim',
  reference_number TEXT,
  publication_date TEXT,
  effective_date TEXT,
  issuing_authority TEXT,
  subject TEXT,
  language TEXT NOT NULL DEFAULT 'English',
  legal_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (legal_status IN ('current', 'amended', 'superseded', 'historical', 'repealed', 'draft', 'unverified')),
  source_record_id TEXT REFERENCES source_records(id),
  original_object_key TEXT,
  mime_type TEXT,
  file_size_bytes INTEGER,
  checksum_sha256 TEXT,
  extraction_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (extraction_status IN ('pending', 'processing', 'complete', 'partial', 'failed', 'not_applicable')),
  verified_at TEXT,
  verified_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(document_type);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(legal_status);
CREATE INDEX IF NOT EXISTS idx_documents_publication_date ON documents(publication_date);
CREATE INDEX IF NOT EXISTS idx_documents_reference_number ON documents(reference_number);
CREATE INDEX IF NOT EXISTS idx_documents_source ON documents(source_record_id);

CREATE TABLE IF NOT EXISTS document_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version_label TEXT NOT NULL,
  version_date TEXT,
  effective_from TEXT,
  effective_to TEXT,
  status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (status IN ('current', 'superseded', 'historical', 'unverified')),
  amending_document_id TEXT REFERENCES documents(id),
  change_summary TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_document_versions_document ON document_versions(document_id);
CREATE INDEX IF NOT EXISTS idx_document_versions_effective ON document_versions(effective_from, effective_to);

CREATE TABLE IF NOT EXISTS document_pages (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number > 0),
  extracted_text TEXT NOT NULL DEFAULT '',
  extraction_method TEXT NOT NULL DEFAULT 'unknown'
    CHECK (extraction_method IN ('native_text', 'ocr', 'manual', 'unknown')),
  extraction_confidence REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(document_id, page_number)
);

CREATE VIRTUAL TABLE IF NOT EXISTS document_search_fts USING fts5(
  document_id UNINDEXED,
  page_number UNINDEXED,
  title,
  reference_number,
  page_text,
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TABLE IF NOT EXISTS team_members (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('owner', 'administrator', 'editor', 'reader')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  invited_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES team_members(user_id),
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, document_id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_events_created ON audit_events(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor ON audit_events(actor_user_id);
