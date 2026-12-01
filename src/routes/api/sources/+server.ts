import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const sourceTypes = new Set(['gazette', 'department_portal', 'manual_upload', 'other_official']);

const canEdit = (role: string) => ['owner', 'administrator', 'editor'].includes(role);

const isOfficialHttpsUrl = (value: string) => {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const officialDomain =
      hostname === 'sikkim.gov.in' ||
      hostname.endsWith('.sikkim.gov.in') ||
      hostname.endsWith('.gov.in') ||
      hostname.endsWith('.nic.in');

    return url.protocol === 'https:' && officialDomain && !url.username && !url.password;
  } catch {
    return false;
  }
};

export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Source catalogue is temporarily unavailable.' }, { status: 503 });
  }

  const result = await db
    .prepare(
      'SELECT id, source_name, source_url, source_type, retrieved_at, verification_status, notes, created_at FROM source_records ORDER BY created_at DESC LIMIT 100'
    )
    .bind()
    .all();

  return json({ sources: result.results });
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEdit(locals.user.role)) {
    return json({ error: 'You do not have permission to add source records.' }, { status: 403 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Source catalogue is temporarily unavailable.' }, { status: 503 });
  }

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const data = payload as Record<string, unknown>;
  const sourceName = typeof data.source_name === 'string' ? data.source_name.trim() : '';
  const sourceUrl = typeof data.source_url === 'string' ? data.source_url.trim() : '';
  const sourceType = typeof data.source_type === 'string' ? data.source_type : '';
  const notes = typeof data.notes === 'string' ? data.notes.trim() : '';

  if (!sourceName || sourceName.length > 160) {
    return json(
      { error: 'Source name is required and must be 160 characters or fewer.' },
      { status: 400 }
    );
  }
  if (!sourceUrl || sourceUrl.length > 500 || !isOfficialHttpsUrl(sourceUrl)) {
    return json(
      { error: 'Use a valid HTTPS URL from an official government or NIC domain.' },
      { status: 400 }
    );
  }
  if (!sourceTypes.has(sourceType)) {
    return json({ error: 'Unsupported source type.' }, { status: 400 });
  }
  if (notes.length > 2000) {
    return json({ error: 'Notes must be 2,000 characters or fewer.' }, { status: 400 });
  }

  const duplicate = await db
    .prepare('SELECT id FROM source_records WHERE source_url = ? LIMIT 1')
    .bind(sourceUrl)
    .all();
  if (duplicate.results.length > 0) {
    return json({ error: 'This official source URL is already registered.' }, { status: 409 });
  }

  const id = crypto.randomUUID();
  const retrievedAt = new Date().toISOString();

  await db.batch([
    db
      .prepare(
        'INSERT INTO source_records (id, source_name, source_url, source_type, retrieved_at, verification_status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(id, sourceName, sourceUrl, sourceType, retrievedAt, 'pending', notes || null),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        crypto.randomUUID(),
        locals.user.id,
        'source.created',
        'source_record',
        id,
        JSON.stringify({ source_type: sourceType })
      )
  ]);

  return json(
    {
      source: {
        id,
        source_name: sourceName,
        source_url: sourceUrl,
        source_type: sourceType,
        retrieved_at: retrievedAt,
        verification_status: 'pending'
      }
    },
    { status: 201 }
  );
};
