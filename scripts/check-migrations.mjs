import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const database = new DatabaseSync(':memory:');
database.exec('PRAGMA foreign_keys = ON');

try {
  const migrationFiles = readdirSync('migrations')
    .filter((file) => /^\d+_.*\.sql$/.test(file))
    .sort();

  assert.ok(
    migrationFiles.length >= 5,
    'Expected all numbered migrations, including document history'
  );

  for (const file of migrationFiles) {
    database.exec(readFileSync(join('migrations', file), 'utf8'));
  }

  const pageColumns = database.prepare('PRAGMA table_info(document_pages)').all();
  for (const column of [
    'source_checksum_sha256',
    'extractor_name',
    'extractor_version',
    'extracted_at'
  ]) {
    assert.ok(
      pageColumns.some((item) => item.name === column),
      `Missing extraction provenance column: ${column}`
    );
  }

  const quickCheck = database.prepare('PRAGMA quick_check').get();
  assert.equal(quickCheck.quick_check, 'ok', 'SQLite integrity check must pass');

  database
    .prepare(
      `INSERT INTO team_members (user_id, email, role)
     VALUES (?, ?, ?)`
    )
    .run('reviewer-1', 'reviewer@example.test', 'administrator');

  database
    .prepare(
      `INSERT INTO source_records
      (id, source_name, source_url, source_type, verification_status)
     VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      'source-1',
      'Official Gazette',
      'https://www.sikkim.gov.in/gazettes/test',
      'gazette',
      'verified'
    );

  database
    .prepare(
      `INSERT INTO documents
      (id, title, document_type, source_record_id, legal_status)
     VALUES (?, ?, ?, ?, ?)`
    )
    .run('document-1', 'Sikkim Brewery Rules', 'rule', 'source-1', 'unverified');

  database
    .prepare(
      `INSERT INTO document_pages
      (
        id, document_id, page_number, extracted_text, extraction_method,
        source_checksum_sha256, extractor_name, extractor_version, extracted_at
      )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      'page-1',
      'document-1',
      1,
      'Breweries shall maintain prescribed records.',
      'native_text',
      'a'.repeat(64),
      'Poppler pdftotext',
      '24.02.0',
      '2026-12-01T00:00:00.000Z'
    );

  database
    .prepare(
      `INSERT INTO document_pages (
        id, document_id, page_number, extracted_text, extraction_method,
        source_checksum_sha256, extractor_name, extractor_version, extracted_at
      )
      SELECT lower(hex(randomblob(16))), ?, json_extract(value, '$.pageNumber'),
        json_extract(value, '$.text'), json_extract(value, '$.method'), ?,
        json_extract(value, '$.extractorName'), json_extract(value, '$.extractorVersion'), ?
      FROM json_each(?)`
    )
    .run(
      'document-1',
      'b'.repeat(64),
      '2026-12-01T00:00:00.000Z',
      JSON.stringify([
        {
          pageNumber: 2,
          text: 'Gazette extraction manifest ingestion test.',
          method: 'native_text',
          extractorName: 'Poppler pdftotext',
          extractorVersion: '24.02.0'
        }
      ])
    );

  const jsonIngestedSearch = database
    .prepare('SELECT COUNT(*) AS total FROM document_search_fts WHERE document_search_fts MATCH ?')
    .get('Gazette');
  assert.equal(jsonIngestedSearch.total, 1, 'Manifest JSON ingestion must update the FTS index');

  const searchBefore = database
    .prepare('SELECT COUNT(*) AS total FROM document_search_fts WHERE document_search_fts MATCH ?')
    .get('Breweries');
  assert.equal(searchBefore.total, 1, 'Page text must be indexed for full-text search');

  const snapshot = database.prepare(
    `INSERT INTO document_history
      (id, document_id, actor_user_id, change_reason, snapshot_json)
     SELECT ?, id, ?, ?, json_object(
       'title', title,
       'document_type', document_type,
       'legal_status', legal_status,
       'source_record_id', source_record_id,
       'updated_at', updated_at
     )
     FROM documents WHERE id = ?`
  );
  snapshot.run('history-1', 'reviewer-1', 'Updated title', 'document-1');

  database
    .prepare("UPDATE documents SET title = ?, updated_at = datetime('now') WHERE id = ?")
    .run('Sikkim Brewery Rules (Updated)', 'document-1');

  const history = database
    .prepare('SELECT snapshot_json, actor_user_id FROM document_history WHERE id = ?')
    .get('history-1');
  const previous = JSON.parse(history.snapshot_json);
  assert.equal(previous.title, 'Sikkim Brewery Rules', 'History must preserve the pre-edit title');
  assert.equal(history.actor_user_id, 'reviewer-1', 'History must retain the editing actor');

  assert.throws(
    () =>
      database
        .prepare('UPDATE document_history SET change_reason = ? WHERE id = ?')
        .run('tampered', 'history-1'),
    /immutable/i,
    'Database must reject updates to document history'
  );
  assert.throws(
    () => database.prepare('DELETE FROM document_history WHERE id = ?').run('history-1'),
    /immutable/i,
    'Database must reject deletion of document history'
  );
  assert.equal(
    database.prepare('SELECT COUNT(*) AS total FROM document_history WHERE id = ?').get('history-1')
      .total,
    1,
    'Rejected mutations must leave the original history record intact'
  );

  const indexedPage = database
    .prepare(
      'SELECT title, page_text FROM document_search_fts WHERE document_id = ? AND page_number = 1'
    )
    .get('document-1');
  assert.equal(indexedPage.title, 'Sikkim Brewery Rules (Updated)');
  const provenance = database
    .prepare(
      'SELECT source_checksum_sha256, extractor_name, extractor_version FROM document_pages WHERE id = ?'
    )
    .get('page-1');
  assert.equal(provenance.extractor_name, 'Poppler pdftotext');
  assert.equal(provenance.source_checksum_sha256, 'a'.repeat(64));
  assert.match(
    indexedPage.page_text,
    /Breweries/,
    'Metadata updates must preserve page text in FTS'
  );

  assert.equal(database.prepare('PRAGMA foreign_key_check').all().length, 0);
  console.log(
    `Validated ${migrationFiles.length} migrations, FTS triggers, document snapshots and foreign keys.`
  );
} finally {
  database.close();
}
