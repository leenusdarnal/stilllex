import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canEditCatalogue, canSetVersionStatus } from '../../../../../lib/server/permissions';

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export const POST: RequestHandler = async ({ params, request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEditCatalogue(locals.user.role)) {
    return json({ error: 'You do not have permission to add version records.' }, { status: 403 });
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Version history is temporarily unavailable.' }, { status: 503 });
  }

  const payload: unknown = await request.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const data = payload as Record<string, unknown>;
  const versionLabel = typeof data.version_label === 'string' ? data.version_label.trim() : '';
  const versionDate = typeof data.version_date === 'string' ? data.version_date.trim() : '';
  const effectiveFrom = typeof data.effective_from === 'string' ? data.effective_from.trim() : '';
  const effectiveTo = typeof data.effective_to === 'string' ? data.effective_to.trim() : '';
  const status = typeof data.status === 'string' ? data.status : 'unverified';
  const amendingDocumentId =
    typeof data.amending_document_id === 'string' ? data.amending_document_id.trim() : '';
  const changeSummary = typeof data.change_summary === 'string' ? data.change_summary.trim() : '';

  if (!versionLabel || versionLabel.length > 120) {
    return json(
      { error: 'Version label is required and must be 120 characters or fewer.' },
      { status: 400 }
    );
  }
  if (
    (versionDate && !isDate(versionDate)) ||
    (effectiveFrom && !isDate(effectiveFrom)) ||
    (effectiveTo && !isDate(effectiveTo))
  ) {
    return json({ error: 'Version dates must use YYYY-MM-DD format.' }, { status: 400 });
  }
  if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) {
    return json(
      { error: 'Effective-to date cannot be earlier than effective-from date.' },
      { status: 400 }
    );
  }
  if (!['unverified', 'current', 'superseded', 'historical'].includes(status)) {
    return json({ error: 'Unsupported version status.' }, { status: 400 });
  }
  if (!canSetVersionStatus(locals.user.role, status)) {
    return json(
      { error: 'Only an owner or administrator can assign a legal version status.' },
      { status: 403 }
    );
  }
  if (changeSummary.length > 2000) {
    return json({ error: 'Change summary must be 2,000 characters or fewer.' }, { status: 400 });
  }

  const parent = await db
    .prepare('SELECT id FROM documents WHERE id = ? LIMIT 1')
    .bind(params.id)
    .all();
  if (parent.results.length === 0) {
    return json({ error: 'Parent document not found.' }, { status: 404 });
  }

  if (amendingDocumentId) {
    const amendment = await db
      .prepare("SELECT id FROM documents WHERE id = ? AND document_type = 'amendment' LIMIT 1")
      .bind(amendingDocumentId)
      .all();
    if (amendment.results.length === 0) {
      return json(
        { error: 'The linked instrument must be an existing amendment document.' },
        { status: 400 }
      );
    }
    const relationship = await db
      .prepare(
        "SELECT id FROM document_relationships WHERE (source_document_id = ? AND target_document_id = ? AND relationship_type = 'amends') OR (source_document_id = ? AND target_document_id = ? AND relationship_type = 'amended_by') LIMIT 1"
      )
      .bind(amendingDocumentId, params.id, params.id, amendingDocumentId)
      .all();
    if (relationship.results.length === 0) {
      return json(
        {
          error: 'Link the amendment to this parent instrument before adding it to version history.'
        },
        { status: 409 }
      );
    }
  }

  if (status !== 'unverified') {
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
        { error: 'Verify the official source before assigning an operative version status.' },
        { status: 409 }
      );
    }
  }

  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        'INSERT INTO document_versions (id, document_id, version_label, version_date, effective_from, effective_to, status, amending_document_id, change_summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        id,
        params.id,
        versionLabel,
        versionDate || null,
        effectiveFrom || null,
        effectiveTo || null,
        status,
        amendingDocumentId || null,
        changeSummary || null
      ),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        crypto.randomUUID(),
        locals.user.id,
        'document.version_created',
        'document_version',
        id,
        JSON.stringify({
          document_id: params.id,
          status,
          amending_document_id: amendingDocumentId || null
        })
      )
  ]);

  return json({ id, document_id: params.id, version_label: versionLabel, status }, { status: 201 });
};
