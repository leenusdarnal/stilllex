export interface ExtractionPage {
  pageNumber: number;
  text: string;
  method: 'native_text' | 'ocr' | 'unknown';
  confidence: number | null;
}

export interface ExtractionManifest {
  schemaVersion: 1;
  source: {
    filename: string;
    sha256: string;
    pageCount: number;
  };
  extraction: {
    nativeExtractor: 'Poppler pdftotext';
    ocrEngine: 'Tesseract OCR';
    ocrLanguage: string;
    extractorVersions: Record<string, string>;
    generatedAt: string;
  };
  pages: ExtractionPage[];
}

const MAX_PAGES = 500;
const MAX_PAGE_TEXT = 20_000;
const MAX_TOTAL_TEXT = 1_500_000;

export function validateExtractionManifest(value: unknown): ExtractionManifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('A valid extraction manifest object is required.');
  }

  const manifest = value as Record<string, unknown>;
  const source = manifest.source as Record<string, unknown> | undefined;
  const extraction = manifest.extraction as Record<string, unknown> | undefined;
  const pages = manifest.pages;

  if (manifest.schemaVersion !== 1 || !source || !extraction || !Array.isArray(pages)) {
    throw new Error('Unsupported or incomplete extraction manifest.');
  }

  if (
    typeof source.filename !== 'string' ||
    !source.filename.trim() ||
    source.filename.length > 255 ||
    /[\\/\\\\]/.test(source.filename)
  ) {
    throw new Error('Manifest source filename is invalid.');
  }
  if (typeof source.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(source.sha256)) {
    throw new Error('Manifest source SHA-256 checksum is invalid.');
  }
  if (
    !Number.isSafeInteger(source.pageCount) ||
    Number(source.pageCount) < 1 ||
    Number(source.pageCount) > MAX_PAGES ||
    pages.length !== source.pageCount
  ) {
    throw new Error(`Manifest must contain every page (1–${MAX_PAGES}).`);
  }
  if (
    extraction.nativeExtractor !== 'Poppler pdftotext' ||
    extraction.ocrEngine !== 'Tesseract OCR' ||
    typeof extraction.ocrLanguage !== 'string' ||
    !/^[a-zA-Z0-9_+-]{2,40}$/.test(extraction.ocrLanguage) ||
    typeof extraction.generatedAt !== 'string' ||
    !Number.isFinite(Date.parse(extraction.generatedAt))
  ) {
    throw new Error('Manifest extraction tool metadata is invalid.');
  }

  const versions = extraction.extractorVersions;
  if (!versions || typeof versions !== 'object' || Array.isArray(versions)) {
    throw new Error('Manifest extractor versions are missing.');
  }
  const versionMap = versions as Record<string, unknown>;
  for (const name of ['pdfinfo', 'pdftotext', 'pdftoppm', 'tesseract']) {
    if (
      typeof versionMap[name] !== 'string' ||
      !versionMap[name].trim() ||
      versionMap[name].length > 120
    ) {
      throw new Error(`Manifest is missing a valid ${name} version.`);
    }
  }

  let totalTextLength = 0;
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index] as Record<string, unknown>;
    if (
      !page ||
      typeof page !== 'object' ||
      page.pageNumber !== index + 1 ||
      typeof page.text !== 'string' ||
      page.text.length > MAX_PAGE_TEXT ||
      !['native_text', 'ocr', 'unknown'].includes(String(page.method)) ||
      (page.confidence !== null &&
        (typeof page.confidence !== 'number' ||
          !Number.isFinite(page.confidence) ||
          page.confidence < 0 ||
          page.confidence > 1))
    ) {
      throw new Error(`Manifest page ${index + 1} is invalid.`);
    }
    if (page.method === 'unknown' && page.text.trim()) {
      throw new Error(`Manifest page ${index + 1} cannot contain text with unknown method.`);
    }
    totalTextLength += page.text.length;
  }

  if (totalTextLength > MAX_TOTAL_TEXT) {
    throw new Error('Manifest extracted text exceeds the 1.5 million character limit.');
  }

  return value as ExtractionManifest;
}
