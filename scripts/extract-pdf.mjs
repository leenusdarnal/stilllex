#!/usr/bin/env node
import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import {
  buildManifest,
  normaliseExtractedText,
  parsePageCount,
  sha256,
  shouldUseOcr,
  validatePdfBuffer
} from './lib/pdf-extraction.mjs';

const execFile = promisify(execFileCallback);
const [inputArg, outputArg, ...options] = process.argv.slice(2);

function option(name, fallback) {
  const prefix = `--${name}=`;
  const found = options.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

async function run(command, args, maxBuffer = 16 * 1024 * 1024) {
  const result = await execFile(command, args, { maxBuffer, encoding: 'utf8' });
  return result.stdout;
}

async function version(command, args) {
  const result = await execFile(command, args, { encoding: 'utf8' });
  return [result.stdout, result.stderr].join('\n').trim().split('\n')[0] || 'unknown';
}

async function main() {
  if (!inputArg || !outputArg || options.some((value) => !value.startsWith('--ocr-lang='))) {
    throw new Error(
      'Usage: node scripts/extract-pdf.mjs <input.pdf> <output.json> [--ocr-lang=eng]'
    );
  }

  const input = resolve(inputArg);
  const output = resolve(outputArg);
  const pdf = await readFile(input);
  validatePdfBuffer(pdf);

  const info = await run('pdfinfo', [input]);
  const pageCount = parsePageCount(info);
  const extractorVersions = {
    pdfinfo: await version('pdfinfo', ['-v']),
    pdftotext: await version('pdftotext', ['-v']),
    pdftoppm: await version('pdftoppm', ['-v']),
    tesseract: await version('tesseract', ['--version'])
  };
  const checksum = sha256(pdf);
  const ocrLanguage = option('ocr-lang', process.env.STILLEX_OCR_LANG ?? 'eng');

  if (!/^[a-zA-Z0-9_+-]{2,40}$/.test(ocrLanguage)) {
    throw new Error('OCR language must be a simple Tesseract language code or combination.');
  }

  const tempDirectory = await mkdtemp(join(tmpdir(), 'stilllex-pdf-'));
  const pages = [];

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const native = normaliseExtractedText(
        await run('pdftotext', [
          '-f',
          String(pageNumber),
          '-l',
          String(pageNumber),
          '-layout',
          '-enc',
          'UTF-8',
          input,
          '-'
        ])
      );

      if (!shouldUseOcr(native)) {
        pages.push({
          pageNumber,
          text: native,
          method: 'native_text',
          confidence: null
        });
        continue;
      }

      const imagePrefix = join(tempDirectory, `page-${pageNumber}`);
      await run('pdftoppm', [
        '-f',
        String(pageNumber),
        '-l',
        String(pageNumber),
        '-singlefile',
        '-png',
        '-r',
        '200',
        input,
        imagePrefix
      ]);
      const imagePath = `${imagePrefix}.png`;
      const ocr = normaliseExtractedText(
        await run('tesseract', [imagePath, 'stdout', '-l', ocrLanguage])
      );

      pages.push({
        pageNumber,
        text: ocr || native,
        method: ocr ? 'ocr' : native ? 'native_text' : 'unknown',
        confidence: null
      });
    }
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }

  const manifest = buildManifest({
    filename: basename(input),
    checksum,
    pageCount,
    pages,
    ocrLanguage,
    extractorVersions
  });

  await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx' });
  const nativePages = pages.filter((page) => page.method === 'native_text').length;
  const ocrPages = pages.filter((page) => page.method === 'ocr').length;
  const emptyPages = pages.filter((page) => page.method === 'unknown').length;

  process.stdout.write(
    `Extracted ${pageCount} pages: ${nativePages} native, ${ocrPages} OCR, ${emptyPages} empty.\n`
  );
  process.stdout.write(`SHA-256: ${checksum}\nManifest: ${output}\n`);
}

main().catch((error) => {
  process.stderr.write(`PDF extraction failed: ${error.message}\n`);
  process.exitCode = 1;
});
