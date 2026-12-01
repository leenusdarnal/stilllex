import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const allowedTypes = new Set([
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

const allowedStatuses = new Set([
  'current',
  'amended',
  'superseded',
  'historical',
  'repealed',
  'draft',
  'unverified'
]);

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export const GET: RequestHandler = async ({ url, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document search is temporarily unavailable.' }, { status: 503 });
  }

  const rawQuery = url.searchParams.get('q')?.trim() ?? '';
  if (rawQuery.length > 120) {
    return json({ error: 'Search query must be 120 characters or fewer.' }, { status: 400 });
  }

  const type = url.searchParams.get('type') ?? '';
  const status = url.searchParams.get('status') ?? '';
  const from = url.searchParams.get('from') ?? '';
  const to = url.searchParams.get('to') ?? '';

  if (type && !allowedTypes.has(type)) {
    return json({ error: 'Unsupported document type.' }, { status: 400 });
  }
  if (status && !allowedStatuses.has(status)) {
    return json({ error: 'Unsupported legal status.' }, { status: 400 });
  }
  if ((from && !isDate(from)) || (to && !isDate(to))) {
    return json({ error: 'Dates must use YYYY-MM-DD format.' }, { status: 400 });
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
  if (from) {
    conditions.push('d.publication_date >= ?');
    values.push(from);
  }
  if (to) {
    conditions.push('d.publication_date <= ?');
    values.push(to);
  }

  const terms = rawQuery.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
  let statement;

  if (terms.length > 0) {
    const matchExpression = terms.map((term) => `"${term.replaceAll('"', '""')}"*`).join(' AND ');
    const where = ['document_search_fts MATCH ?', ...conditions].join(' AND ');

    statement = db
      .prepare(
        `
        SELECT
          d.id, d.title, d.short_title, d.document_type, d.reference_number,
          d.publication_date, d.effective_date, d.issuing_authority,
          d.legal_status, d.source_record_id, d.original_object_key,
          f.page_number,
          snippet(document_search_fts, 4, '<mark>', '</mark>', '…', 18) AS snippet
        FROM document_search_fts f
        JOIN documents d ON d.id = f.document_id
        WHERE ${where}
        ORDER BY bm25(document_search_fts), d.publication_date DESC
        LIMIT ? OFFSET ?
      `
      )
      .bind(matchExpression, ...values, limit, offset);
  } else {
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    statement = db
      .prepare(
        `
        SELECT
          d.id, d.title, d.short_title, d.document_type, d.reference_number,
          d.publication_date, d.effective_date, d.issuing_authority,
          d.legal_status, d.source_record_id, d.original_object_key,
          NULL AS page_number, NULL AS snippet
        FROM documents d
        ${where}
        ORDER BY d.publication_date DESC, d.created_at DESC
        LIMIT ? OFFSET ?
      `
      )
      .bind(...values, limit, offset);
  }

  const result = await statement.all();
  let countResults: Array<Record<string, unknown>>;

  if (terms.length > 0) {
    const countWhere = ['document_search_fts MATCH ?', ...conditions].join(' AND ');
    const count = await db
      .prepare(
        `SELECT COUNT(*) AS total FROM document_search_fts f
         JOIN documents d ON d.id = f.document_id
         WHERE ${countWhere}`
      )
      .bind(
        terms.map((term) => `"${term.replaceAll('"', '""')}"*`).join(' AND '),
        ...values
      )
      .all();
    countResults = count.results;
  } else {
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const count = await db
      .prepare(`SELECT COUNT(*) AS total FROM documents d ${where}`)
      .bind(...values)
      .all();
    countResults = count.results;
  }

  const total = Number((countResults[0] as { total?: number } | undefined)?.total ?? 0);
  return json({ results: result.results, limit, offset, total });
};
