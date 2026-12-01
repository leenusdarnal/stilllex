import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canChangeLegalStatus, canEditCatalogue } from '../../../../lib/server/permissions';

const legalStatuses = new Set([
  'current',
  'amended',
  'superseded',
  'historical',
  'repealed',
  'draft',
  'unverified'
]);

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export const GET: RequestHandler = async ({ params, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document catalogue is temporarily unavailable.' }, { status: 503 });
  }

  const documentResult = await db
    .prepare(
      `SELECT d.*, s.source_name, s.source_url,
        s.verification_status AS source_verification_status
       FROM documents d
       LEFT JOIN source_records s ON s.id = d.source_record_id
       WHERE d.id = ? LIMIT 1`
    )
    .bind(params.id)
    .all();

  const document = documentResult.results[0];
  if (!document) {
    return json({ error: 'Document not found.' }, { status: 404 });
  }

  const [relationships, versions, pages] = await Promise.all([
    db
      .prepare(
        `SELECT r.id, r.relationship_type, r.notes,
          CASE WHEN r.source_document_id = ? THEN 'outgoing' ELSE 'incoming' END AS relationship_direction,
          d.id AS related_document_id, d.title AS related_document_title,
          d.document_type AS related_document_type, d.publication_date AS related_publication_date,
          d.legal_status AS related_legal_status
         FROM document_relationships r
         JOIN documents d
           ON d.id = CASE WHEN r.source_document_id = ? THEN r.target_document_id ELSE r.source_document_id END
         WHERE r.source_document_id = ? OR r.target_document_id = ?
         ORDER BY d.publication_date DESC`
      )
      .bind(params.id, params.id, params.id, params.id)
      .all(),
    db
      .prepare(
        'SELECT id, version_label, version_date, effective_from, effective_to, status, amending_document_id, change_summary FROM document_versions WHERE document_id = ? ORDER BY effective_from DESC, created_at DESC'
      )
      .bind(params.id)
      .all(),
    db
      .prepare(
        'SELECT page_number, extraction_method, extraction_confidence, length(extracted_text) AS text_length FROM document_pages WHERE document_id = ? ORDER BY page_number LIMIT 100'
      )
      .bind(params.id)
      .all()
  ]);

  return json({
    document,
    relationships: relationships.results,
    versions: versions.results,
    pages: pages.results
  });
};

export const PATCH: RequestHandler = async ({ params, request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEditCatalogue(locals.user.role)) {
    return json(
      { error: 'You do not have permission to edit document metadata.' },
      { status: 403 }
    );
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document catalogue is temporarily unavailable.' }, { status: 503 });
  }

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const data = payload as Record<string, unknown>;
  const metadataFields = [
    'title',
    'short_title',
    'reference_number',
    'publication_date',
    'effective_date',
    'issuing_authority',
    'subject',
    'language'
  ] as const;
  const updates: string[] = [];
  const values: Array<string | null> = [];

  for (const field of metadataFields) {
    if (!(field in data)) continue;
    const raw = data[field];
    if (raw !== null && typeof raw !== 'string') {
      return json({ error: `${field} must be text.` }, { status: 400 });
    }
    const value = typeof raw === 'string' ? raw.trim() : null;
    const maxLengths: Record<(typeof metadataFields)[number], number> = {
      title: 240,
      short_title: 160,
      reference_number: 120,
      publication_date: 10,
      effective_date: 10,
      issuing_authority: 160,
      subject: 2000,
      language: 40
    };
    if (value && value.length > maxLengths[field]) {
      return json({ error: `${field} exceeds its allowed length.` }, { status: 400 });
    }
    if ((field === 'publication_date' || field === 'effective_date') && value && !isDate(value)) {
      return json({ error: 'Dates must use YYYY-MM-DD format.' }, { status: 400 });
    }
    if (field === 'title' && !value) {
      return json({ error: 'Document title cannot be empty.' }, { status: 400 });
    }
    if (field === 'language' && !value) {
      return json({ error: 'Language cannot be empty.' }, { status: 400 });
    }
    updates.push(`${field} = ?`);
    values.push(value);
  }

  const legalStatus = data.legal_status;
  if (legalStatus !== undefined) {
    if (!canChangeLegalStatus(locals.user.role)) {
      return json(
        { error: 'Only an owner or administrator can change legal status.' },
        { status: 403 }
      );
    }
    if (typeof legalStatus !== 'string' || !legalStatuses.has(legalStatus)) {
      return json({ error: 'Unsupported legal status.' }, { status: 400 });
    }

    if (['current', 'amended', 'superseded', 'historical', 'repealed'].includes(legalStatus)) {
      const source = await db
        .prepare(
          `SELECT s.verification_status FROM documents d
           JOIN source_records s ON s.id = d.source_record_id
           WHERE d.id = ? LIMIT 1`
        )
        .bind(params.id)
        .all();
      if (
        (source.results[0] as { verification_status?: string } | undefined)?.verification_status !==
        'verified'
      ) {
        return json(
          { error: 'Verify the official source before assigning an operative legal status.' },
          { status: 409 }
        );
      }
    }

    updates.push('legal_status = ?');
    values.push(legalStatus);
    if (legalStatus !== 'unverified' && legalStatus !== 'draft') {
      updates.push('verified_at = ?');
      values.push(new Date().toISOString());
      updates.push('verified_by = ?');
      values.push(locals.user.id);
    }
  }

  if (updates.length === 0) {
    return json({ error: 'No supported fields were supplied.' }, { status: 400 });
  }

  updates.push("updated_at = datetime('now')");
  values.push(params.id);

  const existing = await db
    .prepare('SELECT id FROM documents WHERE id = ? LIMIT 1')
    .bind(params.id)
    .all();
  if (existing.results.length === 0) {
    return json({ error: 'Document not found.' }, { status: 404 });
  }

  const changedFields = [
    ...metadataFields.filter((field) => field in data),
    ...(legalStatus !== undefined ? ['legal_status'] : [])
  ];
  const snapshotId = crypto.randomUUID();
  const auditId = crypto.randomUUID();

  // D1 batch executes these statements atomically: a failed update cannot
  // leave a history snapshot without its corresponding metadata change/audit.
  await db.batch([
    db
      .prepare(
        `
        INSERT INTO document_history (id, document_id, actor_user_id, change_reason, snapshot_json)
        SELECT ?, id, ?, ?, json_object(
          'title', title,
          'short_title', short_title,
          'document_type', document_type,
          'jurisdiction', jurisdiction,
          'reference_number', reference_number,
          'publication_date', publication_date,
          'effective_date', effective_date,
          'issuing_authority', issuing_authority,
          'subject', subject,
          'language', language,
          'legal_status', legal_status,
          'source_record_id', source_record_id,
          'original_object_key', original_object_key,
          'mime_type', mime_type,
          'file_size_bytes', file_size_bytes,
          'checksum_sha256', checksum_sha256,
          'extraction_status', extraction_status,
          'verified_at', verified_at,
          'verified_by', verified_by,
          'created_at', created_at,
          'updated_at', updated_at
        )
        FROM documents WHERE id = ?
      `
      )
      .bind(snapshotId, locals.user.id, `Updated: ${changedFields.join(', ')}`, params.id),
    db.prepare(`UPDATE documents SET ${updates.join(', ')} WHERE id = ?`).bind(...values),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        auditId,
        locals.user.id,
        'document.updated',
        'document',
        params.id,
        JSON.stringify({ fields: changedFields, history_snapshot_id: snapshotId })
      )
  ]);

  return json({ id: params.id, updated: true });
};
