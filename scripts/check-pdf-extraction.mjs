import assert from 'node:assert/strict';
import { validateExtractionManifest } from '../src/lib/server/extraction-manifest.ts';
import {
  buildManifest,
  parsePageCount,
  normaliseExtractedText,
  sha256,
  shouldUseOcr,
  validatePdfBuffer
} from './lib/pdf-extraction.mjs';

const minimalHeader = Buffer.from('%PDF-1.7\nbody');
validatePdfBuffer(minimalHeader);
assert.throws(() => validatePdfBuffer(Buffer.from('not a pdf')), /PDF signature/);
assert.equal(sha256(minimalHeader).length, 64);
assert.equal(parsePageCount('Title: test\nPages: 12\nPage size: A4'), 12);
assert.throws(() => parsePageCount('Pages: 0'), /between 1 and 500/);
assert.equal(normaliseExtractedText('one\r\ntwo\u0000\n\n\nthree'), 'one\ntwo\n\nthree');
assert.equal(shouldUseOcr('tiny text'), true);
assert.equal(
  shouldUseOcr('This is enough extracted text for a normal page of a Gazette document.'),
  false
);

const manifest = buildManifest({
  filename: 'gazette.pdf',
  checksum: sha256(minimalHeader),
  pageCount: 2,
  ocrLanguage: 'eng',
  extractorVersions: {
    pdfinfo: '24.02.0',
    pdftotext: '24.02.0',
    pdftoppm: '24.02.0',
    tesseract: '5.3.0'
  },
  pages: [
    { pageNumber: 1, text: 'Page one', method: 'native_text', confidence: null },
    { pageNumber: 2, text: 'Page two', method: 'ocr', confidence: null }
  ]
});
assert.equal(manifest.schemaVersion, 1);
assert.equal(manifest.pages.length, 2);
assert.equal(manifest.extraction.extractorVersions.pdftotext, '24.02.0');
const validated = validateExtractionManifest(manifest);
assert.equal(validated.source.pageCount, 2);
assert.throws(
  () =>
    validateExtractionManifest({
      ...manifest,
      source: { ...manifest.source, filename: '../unsafe.pdf' }
    }),
  /filename is invalid/
);
assert.throws(
  () => validateExtractionManifest({ ...manifest, pages: [manifest.pages[1], manifest.pages[0]] }),
  /page 1 is invalid/
);
assert.throws(
  () =>
    buildManifest({
      filename: 'bad.pdf',
      checksum: '0'.repeat(64),
      pageCount: 2,
      ocrLanguage: 'eng',
      extractorVersions: {},
      pages: [{ pageNumber: 2, text: '', method: 'unknown', confidence: null }]
    }),
  /exactly one ordered entry/
);

process.stdout.write('PDF extraction helper tests passed.\n');
