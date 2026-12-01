import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document history is temporarily unavailable.' }, { status: 503 });
  }

  const document = await db
    .prepare('SELECT id FROM documents WHERE id = ? LIMIT 1')
    .bind(params.id)
    .all();

  if (document.results.length === 0) {
    return json({ error: 'Document not found.' }, { status: 404 });
  }

  const result = await db
    .prepare(
      `SELECT h.id, h.actor_user_id, h.change_reason, h.snapshot_json, h.captured_at,
        tm.email AS actor_email, tm.display_name AS actor_display_name
       FROM document_history h
       LEFT JOIN team_members tm ON tm.user_id = h.actor_user_id
       WHERE h.document_id = ?
       ORDER BY h.captured_at DESC, h.id DESC
       LIMIT 100`
    )
    .bind(params.id)
    .all();

  return json({
    document_id: params.id,
    history: result.results.map((entry) => ({
      ...entry,
      snapshot: typeof entry.snapshot_json === 'string'
        ? JSON.parse(entry.snapshot_json)
        : null,
      snapshot_json: undefined
    }))
  });
};
