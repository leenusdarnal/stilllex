import { createHash } from 'node:crypto';

export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;
export const MIN_NATIVE_TEXT_LENGTH = 40;

export function validatePdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    throw new Error('Input is not a readable PDF file.');
  }
  if (buffer.length > MAX_PDF_BYTES) {
    throw new Error('PDF exceeds the 100 MiB extraction limit.');
  }
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Input does not have a valid PDF signature.');
  }
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function normaliseExtractedText(value) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\f]+/g, ' ')
    .replace(/[ \u00a0]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function shouldUseOcr(text) {
  return normaliseExtractedText(text).replace(/\s/g, '').length < MIN_NATIVE_TEXT_LENGTH;
}

export function parsePageCount(pdfInfo) {
  const match = String(pdfInfo).match(/^Pages:\s+(\d+)\s*$/m);
  if (!match) throw new Error('Could not determine the PDF page count (pdfinfo).');
  const count = Number(match[1]);
  if (!Number.isSafeInteger(count) || count < 1 || count > MAX_PDF_PAGES) {
    throw new Error(`PDF page count must be between 1 and ${MAX_PDF_PAGES}.`);
  }
  return count;
}

export function buildManifest({
  filename,
  checksum,
  pageCount,
  pages,
  ocrLanguage,
  extractorVersions
}) {
  if (pages.length !== pageCount || pages.some((page, index) => page.pageNumber !== index + 1)) {
    throw new Error('Extraction manifest must contain exactly one ordered entry per PDF page.');
  }
  return {
    schemaVersion: 1,
    source: { filename, sha256: checksum, pageCount },
    extraction: {
      nativeExtractor: 'Poppler pdftotext',
      ocrEngine: 'Tesseract OCR',
      ocrLanguage,
      extractorVersions,
      generatedAt: new Date().toISOString()
    },
    pages
  };
}
