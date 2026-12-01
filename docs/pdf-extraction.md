# Local PDF extraction

StillLex extracts PDF text on a trusted operator workstation. This keeps PDF parsing and OCR out of the Cloudflare Worker runtime and avoids paid OCR services.

## Requirements

Install the following open-source command-line tools and make them available on `PATH`:

- Poppler utilities: `pdfinfo`, `pdftotext`, and `pdftoppm`.
- Tesseract OCR, with the required language data (English by default).

On Debian/Ubuntu, the packages are commonly available as `poppler-utils` and `tesseract-ocr`. On macOS, install Poppler and Tesseract using the package manager you already use. On Windows, install the corresponding official Poppler and Tesseract builds and add their binary folders to `PATH`.

Check the installations:

```sh
pdfinfo -v
pdftotext -v
pdftoppm -v
tesseract --version
tesseract --list-langs
```

## Run extraction

From the repository root:

```sh
node scripts/extract-pdf.mjs ./source.pdf ./source.extraction.json
```

For another installed Tesseract language or combination:

```sh
node scripts/extract-pdf.mjs ./source.pdf ./source.extraction.json --ocr-lang=eng+hin
```

Alternatively set `STILLEX_OCR_LANG`. The default is `eng`.

The output path must not already exist; choose a new path for each extraction attempt. The command prints the source SHA-256 and page counts by extraction method.

## Processing behaviour

1. Validate the PDF signature and enforce a 100 MiB file limit.
2. Read the page count with `pdfinfo`; PDFs over 500 pages are rejected.
3. Extract each page with `pdftotext` using layout preservation.
4. If a page has fewer than 40 non-whitespace characters, render that page at 200 DPI and try Tesseract OCR.
5. Record each page's number, text, method (`native_text`, `ocr`, or `unknown`) and a null confidence value (confidence scoring is not yet implemented).
6. Write a JSON manifest with the source filename, SHA-256 checksum, page count and extraction toolchain metadata.

The original PDF is never modified. Temporary page images are removed after processing. The command does not download remote URLs, follow redirects, upload files, write to D1, or change a document's legal status.

## Important limitations

- OCR output is a search aid, not an authoritative legal text. Always compare it with the original PDF before relying on wording, section numbers, dates, rates or amounts.
- The current manifest is a local intermediate artifact. Authenticated manifest ingestion, page-level D1 writes, reprocessing/version handling and a real Gazette test corpus remain subsequent work.
- Tesseract language packs must be installed locally. The script does not download language data.
- Very large or malformed PDFs can still consume significant local CPU and memory; the page and file limits are deliberate safeguards.
