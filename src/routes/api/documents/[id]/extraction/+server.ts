import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canEditCatalogue } from '../../../../../lib/server/permissions';
import { validateExtractionManifest } from '../../../../../lib/server/extraction-manifest';

const MAX_REQUEST_BYTES = 1_800_000;

export const POST: RequestHandler = async ({ params, request, locals, platform }) => {
  if (!locals.user) {
    return json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!canEditCatalogue(locals.user.role)) {
    return json(
      { error: 'You do not have permission to import extracted document text.' },
      { status: 403 }
    );
  }

  const db = platform?.env?.DB;
  if (!db) {
    return json({ error: 'Document extraction is temporarily unavailable.' }, { status: 503 });
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return json(
      { error: 'Extraction manifest exceeds the 1.8 MB request limit.' },
      { status: 413 }
    );
  }

  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) {
    return json(
      { error: 'Extraction manifest exceeds the 1.8 MB request limit.' },
      { status: 413 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return json({ error: 'Request body must contain valid JSON.' }, { status: 400 });
  }

  let manifest;
  try {
    manifest = validateExtractionManifest(payload);
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : 'Invalid extraction manifest.' },
      { status: 400 }
    );
  }

  const documentResult = await db
    .prepare(
      `SELECT d.id, d.checksum_sha256, d.source_record_id,
        s.checksum_sha256 AS source_checksum_sha256,
        s.verification_status AS source_verification_status
       FROM documents d
       LEFT JOIN source_records s ON s.id = d.source_record_id
       WHERE d.id = ? LIMIT 1`
    )
    .bind(params.id)
    .all();

  const document = documentResult.results[0] as
    | {
        id: string;
        checksum_sha256: string | null;
        source_record_id: string | null;
        source_checksum_sha256: string | null;
        source_verification_status: string | null;
      }
    | undefined;

  if (!document) {
    return json({ error: 'Document not found.' }, { status: 404 });
  }
  if (!document.source_record_id || document.source_verification_status !== 'verified') {
    return json(
      { error: 'Verify the official source record before importing extracted text.' },
      { status: 409 }
    );
  }

  const storedChecksums = [document.checksum_sha256, document.source_checksum_sha256].filter(
    (checksum): checksum is string => typeof checksum === 'string' && checksum.length > 0
  );
  if (
    storedChecksums.some(
      (checksum) => checksum.toLowerCase() !== manifest.source.sha256.toLowerCase()
    )
  ) {
    return json(
      { error: 'Manifest checksum does not match the registered source/document PDF checksum.' },
      { status: 409 }
    );
  }

  const nativePages = manifest.pages.filter((page) => page.method === 'native_text').length;
  const ocrPages = manifest.pages.filter((page) => page.method === 'ocr').length;
  const emptyPages = manifest.pages.filter((page) => page.method === 'unknown').length;
  const extractionStatus = emptyPages > 0 ? 'partial' : 'complete';
  const pages = manifest.pages.map((page) => ({
    ...page,
    extractorName:
      page.method === 'native_text'
        ? manifest.extraction.nativeExtractor
        : page.method === 'ocr'
          ? manifest.extraction.ocrEngine
          : null,
    extractorVersion:
      page.method === 'native_text'
        ? manifest.extraction.extractorVersions.pdftotext
        : page.method === 'ocr'
          ? manifest.extraction.extractorVersions.tesseract
          : null
  }));

  await db.batch([
    db.prepare('DELETE FROM document_pages WHERE document_id = ?').bind(params.id),
    db
      .prepare(
        `INSERT INTO document_pages (
          id, document_id, page_number, extracted_text, extraction_method,
          extraction_confidence, source_checksum_sha256, extractor_name,
          extractor_version, extracted_at
        )
        SELECT lower(hex(randomblob(16))), ?, CAST(json_extract(value, '$.pageNumber') AS INTEGER),
          json_extract(value, '$.text'), json_extract(value, '$.method'),
          json_extract(value, '$.confidence'), ?, json_extract(value, '$.extractorName'),
          json_extract(value, '$.extractorVersion'), ?
        FROM json_each(?)`
      )
      .bind(
        params.id,
        manifest.source.sha256.toLowerCase(),
        manifest.extraction.generatedAt,
        JSON.stringify(pages)
      ),
    db
      .prepare(
        `UPDATE documents
         SET extraction_status = ?, checksum_sha256 = COALESCE(checksum_sha256, ?),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(extractionStatus, manifest.source.sha256.toLowerCase(), params.id),
    db
      .prepare(
        'INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        crypto.randomUUID(),
        locals.user.id,
        'document.extraction_imported',
        'document',
        params.id,
        JSON.stringify({
          source_checksum_sha256: manifest.source.sha256.toLowerCase(),
          page_count: manifest.source.pageCount,
          native_pages: nativePages,
          ocr_pages: ocrPages,
          empty_pages: emptyPages,
          extraction_status: extractionStatus,
          extractor_versions: manifest.extraction.extractorVersions
        })
      )
  ]);

  return json({
    document_id: params.id,
    source_checksum_sha256: manifest.source.sha256.toLowerCase(),
    page_count: manifest.source.pageCount,
    native_pages: nativePages,
    ocr_pages: ocrPages,
    empty_pages: emptyPages,
    extraction_status: extractionStatus
  });
};
