CREATE TRIGGER IF NOT EXISTS prevent_document_history_update
BEFORE UPDATE ON document_history
BEGIN
  SELECT RAISE(ABORT, 'document_history records are immutable');
END;

CREATE TRIGGER IF NOT EXISTS prevent_document_history_delete
BEFORE DELETE ON document_history
BEGIN
  SELECT RAISE(ABORT, 'document_history records are immutable');
END;
