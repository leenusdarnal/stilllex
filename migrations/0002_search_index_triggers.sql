-- Keep the FTS index in sync with document metadata and extracted pages.
-- Page 0 is reserved for searchable document-level metadata.

CREATE TRIGGER IF NOT EXISTS documents_fts_after_insert
AFTER INSERT ON documents
BEGIN
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  VALUES (NEW.id, 0, NEW.title, COALESCE(NEW.reference_number, ''), COALESCE(NEW.subject, ''));
END;

CREATE TRIGGER IF NOT EXISTS documents_fts_after_update
AFTER UPDATE OF title, reference_number, subject ON documents
BEGIN
  DELETE FROM document_search_fts WHERE document_id = OLD.id AND page_number = 0;
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  VALUES (NEW.id, 0, NEW.title, COALESCE(NEW.reference_number, ''), COALESCE(NEW.subject, ''));
END;

CREATE TRIGGER IF NOT EXISTS documents_fts_after_delete
AFTER DELETE ON documents
BEGIN
  DELETE FROM document_search_fts WHERE document_id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS document_pages_fts_after_insert
AFTER INSERT ON document_pages
BEGIN
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  SELECT NEW.document_id, NEW.page_number, d.title, COALESCE(d.reference_number, ''), NEW.extracted_text
  FROM documents d WHERE d.id = NEW.document_id;
END;

CREATE TRIGGER IF NOT EXISTS document_pages_fts_after_update
AFTER UPDATE OF document_id, page_number, extracted_text ON document_pages
BEGIN
  DELETE FROM document_search_fts WHERE document_id = OLD.document_id AND page_number = OLD.page_number;
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  SELECT NEW.document_id, NEW.page_number, d.title, COALESCE(d.reference_number, ''), NEW.extracted_text
  FROM documents d WHERE d.id = NEW.document_id;
END;

CREATE TRIGGER IF NOT EXISTS document_pages_fts_after_delete
AFTER DELETE ON document_pages
BEGIN
  DELETE FROM document_search_fts WHERE document_id = OLD.document_id AND page_number = OLD.page_number;
END;

INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
SELECT d.id, 0, d.title, COALESCE(d.reference_number, ''), COALESCE(d.subject, '')
FROM documents d
WHERE NOT EXISTS (
  SELECT 1 FROM document_search_fts f WHERE f.document_id = d.id AND f.page_number = 0
);

INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
SELECT p.document_id, p.page_number, d.title, COALESCE(d.reference_number, ''), p.extracted_text
FROM document_pages p
JOIN documents d ON d.id = p.document_id
WHERE NOT EXISTS (
  SELECT 1 FROM document_search_fts f
  WHERE f.document_id = p.document_id AND f.page_number = p.page_number
);
