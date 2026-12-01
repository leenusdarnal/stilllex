import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const documentTypes = new Set([
  'act',
  'rule',
  'regulation',
  'amendment',
  'gazette_notification',
  'circular',
  'order',
  'instruction',
  'form',
  'other'
]);

const canEdit = (role: string) => ['owner', 'administrator', 'editor'].includes(role);
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export const GET: RequestHandler = async ({ url, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document catalogue is temporarily unavailable.' }, { status: 503 });
  }

  const type = url.searchParams.get('type') ?? '';
  const status = url.searchParams.get('status') ?? '';
  if (type && !documentTypes.has(type)) {
    return json({ error: 'Unsupported document type.' }, { status: 400 });
  }
  if (
    status &&
    !['current', 'amended', 'superseded', 'historical', 'repealed', 'draft', 'unverified'].includes(
      status
    )
  ) {
    return json({ error: 'Unsupported legal status.' }, { status: 400 });
  }

  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 20) || 20, 1), 50);
  const offset = Math.min(Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0), 1000);
  const conditions: string[] = [];
  const values: Array<string | number | null> = [];

  if (type) {
    conditions.push('d.document_type = ?');
    values.push(type);
  }
  if (status) {
    conditions.push('d.legal_status = ?');
    values.push(status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await db
    .prepare(
      `
      SELECT
        d.id, d.title, d.short_title, d.document_type, d.jurisdiction,
        d.reference_number, d.publication_date, d.effective_date,
        d.issuing_authority, d.subject, d.language, d.legal_status,
        d.extraction_status, d.verified_at, d.created_at, d.updated_at,
        s.source_name, s.source_url, s.verification_status AS source_verification_status
      FROM documents d
      LEFT JOIN source_records s ON s.id = d.source_record_id
      ${where}
      ORDER BY d.publication_date DESC, d.created_at DESC
      LIMIT ? OFFSET ?
      `
    )
    .bind(...values, limit, offset)
    .all();

  const count = await db
    .prepare(`SELECT COUNT(*) AS total FROM documents d ${where}`)
    .bind(...values)
    .all();
  const total = Number((count.results[0] as { total?: number } | undefined)?.total ?? 0);

  return json({ documents: result.results, limit, offset, total });
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEdit(locals.user.role)) {
    return json({ error: 'You do not have permission to add documents.' }, { status: 403 });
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
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const shortTitle = typeof data.short_title === 'string' ? data.short_title.trim() : '';
  const documentType = typeof data.document_type === 'string' ? data.document_type : '';
  const sourceRecordId =
    typeof data.source_record_id === 'string' ? data.source_record_id.trim() : '';
  const referenceNumber =
    typeof data.reference_number === 'string' ? data.reference_number.trim() : '';
  const publicationDate =
    typeof data.publication_date === 'string' ? data.publication_date.trim() : '';
  const effectiveDate = typeof data.effective_date === 'string' ? data.effective_date.trim() : '';
  const issuingAuthority =
    typeof data.issuing_authority === 'string' ? data.issuing_authority.trim() : '';
  const subject = typeof data.subject === 'string' ? data.subject.trim() : '';
  const language = typeof data.language === 'string' ? data.language.trim() : 'English';

  if (!title || title.length > 240) {
    return json(
      { error: 'Document title is required and must be 240 characters or fewer.' },
      { status: 400 }
    );
  }
  if (shortTitle.length > 160 || referenceNumber.length > 120) {
    return json(
      { error: 'Short title or reference number exceeds the allowed length.' },
      { status: 400 }
    );
  }
  if (!documentTypes.has(documentType)) {
    return json({ error: 'Unsupported document type.' }, { status: 400 });
  }
  if (!sourceRecordId) {
    return json({ error: 'A source record is required.' }, { status: 400 });
  }
  if ((publicationDate && !isDate(publicationDate)) || (effectiveDate && !isDate(effectiveDate))) {
    return json({ error: 'Dates must use YYYY-MM-DD format.' }, { status: 400 });
  }
  if (issuingAuthority.length > 160 || subject.length > 2000 || !language || language.length > 40) {
    return json(
      { error: 'Issuing authority, subject or language exceeds the allowed length.' },
      { status: 400 }
    );
  }

  const source = await db
    .prepare(
      "SELECT id FROM source_records WHERE id = ? AND verification_status != 'rejected' LIMIT 1"
    )
    .bind(sourceRecordId)
    .all();

  if (source.results.length === 0) {
    return json(
      { error: 'The selected source record does not exist or has been rejected.' },
      { status: 400 }
    );
  }

  const duplicate = await db
    .prepare(
      "SELECT id FROM documents WHERE lower(title) = lower(?) AND ifnull(reference_number, '') = ifnull(?, '') AND ifnull(publication_date, '') = ifnull(?, '') LIMIT 1"
    )
    .bind(title, referenceNumber || null, publicationDate || null)
    .all();
  if (duplicate.results.length > 0) {
    return json(
      {
        error:
          'A document with the same title, reference number and publication date is already registered.'
      },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `INSERT INTO documents (
          id, title, short_title, document_type, jurisdiction, reference_number,
          publication_date, effective_date, issuing_authority, subject, language,
          legal_status, source_record_id
        ) VALUES (?, ?, ?, ?, 'Sikkim', ?, ?, ?, ?, ?, ?, 'unverified', ?)`
      )
      .bind(
        id,
        title,
        shortTitle || null,
        documentType,
        referenceNumber || null,
        publicationDate || null,
        effectiveDate || null,
        issuingAuthority || null,
        subject || null,
        language,
        sourceRecordId
      ),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        crypto.randomUUID(),
        locals.user.id,
        'document.created',
        'document',
        id,
        JSON.stringify({ document_type: documentType, source_record_id: sourceRecordId })
      )
  ]);

  return json(
    {
      document: {
        id,
        title,
        short_title: shortTitle || null,
        document_type: documentType,
        jurisdiction: 'Sikkim',
        reference_number: referenceNumber || null,
        publication_date: publicationDate || null,
        effective_date: effectiveDate || null,
        issuing_authority: issuingAuthority || null,
        subject: subject || null,
        language,
        legal_status: 'unverified',
        source_record_id: sourceRecordId
      }
    },
    { status: 201 }
  );
};
