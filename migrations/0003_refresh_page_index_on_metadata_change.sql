-- Keep page-level FTS rows aligned when document metadata changes.
DROP TRIGGER IF EXISTS documents_fts_after_update;

CREATE TRIGGER documents_fts_after_update
AFTER UPDATE OF title, reference_number, subject ON documents
BEGIN
  DELETE FROM document_search_fts WHERE document_id = OLD.id;
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  VALUES (NEW.id, 0, NEW.title, COALESCE(NEW.reference_number, ''), COALESCE(NEW.subject, ''));
  INSERT INTO document_search_fts (document_id, page_number, title, reference_number, page_text)
  SELECT p.document_id, p.page_number, NEW.title, COALESCE(NEW.reference_number, ''), p.extracted_text
  FROM document_pages p
  WHERE p.document_id = NEW.id;
END;
