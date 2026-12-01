# StillLex implementation roadmap

## Phase 0 — Source and requirements validation

- Inventory Sikkim Acts, Rules, Regulations, Gazette notifications, circulars and orders.
- Identify official source pages and historical Gazette access.
- Record gaps, duplicate files, scanned PDFs and documents requiring manual verification.
- Confirm metadata fields and legal-status workflow with the intended team.

**Exit criteria:** approved source register, intake checklist and first-priority document list.

## Phase 1 — Application foundation

- Establish SvelteKit 3, Svelte 5, TypeScript, Vite 8 and Tailwind CSS 4.
- Establish the Editorial Warm application shell and responsive navigation.
- Define Cloudflare Worker, D1 and R2 bindings.
- Add initial database schema and CI quality gates.

**Exit criteria:** application builds for Cloudflare, responsive shell reviewed, schema migration applies locally and CI is green.

## Phase 2 — Document repository

- Build authenticated document upload and metadata entry.
- Store original PDFs privately in R2.
- Capture source URL, source retrieval time, checksum, publication date, effective date and issuing authority.
- Add document preview/download with server-side authorization.
- Add duplicate detection and safe re-upload/version handling.

**Exit criteria:** a team editor can upload a source document, a reviewer can verify its metadata, and a reader can access it only after authorization.

## Phase 3 — Search

- Extract text from digitally generated PDFs and run OCR fallback for scans.
- Store page-level extracted text and extraction provenance.
- Index title, reference number, section/rule text and page text with D1 FTS5.
- Add exact phrase, keyword, document type, date and legal-status filters.
- Return page-level snippets and open the original PDF at the matching page.

**Exit criteria:** verified test corpus produces repeatable, relevant search results with correct document and page references.

## Phase 4 — Legal status and amendment history

- Represent each amending instrument as a separate document.
- Link amended instruments to their parent Act/Rule.
- Track publication date separately from effective date.
- Display current, amended, superseded, historical and repealed status with provenance.
- Add document-to-document relationships and change summaries.

**Exit criteria:** users can trace a principal instrument and its amendment chain without overwriting the original source.

## Phase 5 — Team access and audit

- Configure identity provider / Cloudflare Access integration.
- Enforce owner, administrator, editor and reader permissions server-side.
- Add member invitation and deactivation workflows.
- Audit uploads, metadata edits, verification, downloads and permission changes.
- Define backup and recovery procedures.

**Exit criteria:** role tests pass and unauthorized users cannot access document metadata or R2 objects.

## Phase 6 — Quality and release

- Test real source PDFs, OCR accuracy, search ranking and page navigation.
- Complete accessibility, keyboard, mobile and browser checks.
- Review security headers, file validation, upload limits and private storage.
- Verify database migrations, backup/restore and deployment rollback.
- Deploy only after all release gates pass.

**Exit criteria:** documented acceptance test results, no critical/high security findings, green CI and owner sign-off.

## Out of scope for the initial release

- AI chat or generated legal advice.
- Public self-registration or public document sharing.
- A separate central-law collection.
- Automated legal-status conclusions without human verification.
