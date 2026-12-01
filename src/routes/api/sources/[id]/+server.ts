import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canVerifySources } from '../../../../lib/server/permissions';

const allowedStatuses = new Set(['verified', 'rejected', 'needs_review']);

export const PATCH: RequestHandler = async ({ params, request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canVerifySources(locals.user.role)) {
    return json(
      { error: 'Only an owner or administrator can verify source records.' },
      { status: 403 }
    );
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Source verification is temporarily unavailable.' }, { status: 503 });
  }

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const status = (payload as Record<string, unknown>).verification_status;
  const notesValue = (payload as Record<string, unknown>).notes;
  if (notesValue !== undefined && typeof notesValue !== 'string') {
    return json({ error: 'Verification notes must be text.' }, { status: 400 });
  }
  const notes = typeof notesValue === 'string' ? notesValue.trim() || null : null;

  if (typeof status !== 'string' || !allowedStatuses.has(status)) {
    return json({ error: 'Choose verified, rejected or needs_review.' }, { status: 400 });
  }
  if (notes && notes.length > 2000) {
    return json(
      { error: 'Verification notes must be 2,000 characters or fewer.' },
      { status: 400 }
    );
  }

  const existing = await db
    .prepare('SELECT id FROM source_records WHERE id = ? LIMIT 1')
    .bind(params.id)
    .all();
  if (existing.results.length === 0) {
    return json({ error: 'Source record not found.' }, { status: 404 });
  }

  await db.batch([
    db
      .prepare(
        "UPDATE source_records SET verification_status = ?, notes = CASE WHEN ? IS NULL THEN notes WHEN notes IS NULL OR notes = '' THEN ? ELSE notes || char(10) || ? END WHERE id = ?"
      )
      .bind(status, notes, notes, notes, params.id),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        crypto.randomUUID(),
        locals.user.id,
        'source.verification_changed',
        'source_record',
        params.id,
        JSON.stringify({ verification_status: status })
      )
  ]);

  return json({ id: params.id, verification_status: status });
};
