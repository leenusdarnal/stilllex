ALTER TABLE document_pages ADD COLUMN source_checksum_sha256 TEXT;
ALTER TABLE document_pages ADD COLUMN extractor_name TEXT;
ALTER TABLE document_pages ADD COLUMN extractor_version TEXT;
ALTER TABLE document_pages ADD COLUMN extracted_at TEXT;

CREATE INDEX IF NOT EXISTS idx_document_pages_extraction
  ON document_pages(document_id, extraction_method, page_number);
