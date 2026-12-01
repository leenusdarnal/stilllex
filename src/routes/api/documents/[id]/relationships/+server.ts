import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canEditCatalogue } from '../../../../../lib/server/permissions';

const relationshipTypes = new Set([
  'amends',
  'amended_by',
  'repeals',
  'repealed_by',
  'supersedes',
  'superseded_by',
  'corrects',
  'related'
]);

export const POST: RequestHandler = async ({ params, request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEditCatalogue(locals.user.role)) {
    return json(
      { error: 'You do not have permission to link legal instruments.' },
      { status: 403 }
    );
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document relationships are temporarily unavailable.' }, { status: 503 });
  }

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const data = payload as Record<string, unknown>;
  const targetId =
    typeof data.target_document_id === 'string' ? data.target_document_id.trim() : '';
  const relationshipType = typeof data.relationship_type === 'string' ? data.relationship_type : '';
  const notes = typeof data.notes === 'string' ? data.notes.trim() : '';

  if (!targetId || targetId === params.id) {
    return json({ error: 'Select a different existing document.' }, { status: 400 });
  }
  if (!relationshipTypes.has(relationshipType)) {
    return json({ error: 'Unsupported relationship type.' }, { status: 400 });
  }
  if (notes.length > 1000) {
    return json(
      { error: 'Relationship notes must be 1,000 characters or fewer.' },
      { status: 400 }
    );
  }

  const documents = await db
    .prepare('SELECT id FROM documents WHERE id IN (?, ?)')
    .bind(params.id, targetId)
    .all();
  if (documents.results.length !== 2) {
    return json(
      { error: 'Both legal instruments must exist before they can be linked.' },
      { status: 404 }
    );
  }

  const id = crypto.randomUUID();
  try {
    await db.batch([
      db
        .prepare(
          'INSERT INTO document_relationships (id, source_document_id, target_document_id, relationship_type, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(id, params.id, targetId, relationshipType, notes || null, locals.user.id),
      db
        .prepare(
          'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(
          crypto.randomUUID(),
          locals.user.id,
          'document.relationship_created',
          'document_relationship',
          id,
          JSON.stringify({
            source_document_id: params.id,
            target_document_id: targetId,
            relationship_type: relationshipType
          })
        )
    ]);
  } catch (error) {
    if (error instanceof Error && /unique constraint/i.test(error.message)) {
      return json(
        { error: 'This relationship already exists. Check the document history.' },
        { status: 409 }
      );
    }
    throw error;
  }

  return json(
    {
      id,
      source_document_id: params.id,
      target_document_id: targetId,
      relationship_type: relationshipType
    },
    { status: 201 }
  );
};
