# StillLex implementation roadmap

## Budget and deployment constraints

StillLex must remain operable without project funding. The implementation will use free-tier infrastructure and open-source dependencies only. No paid plan, add-on, AI API, custom domain purchase or usage-based service may be enabled without explicit approval.

- Cloudflare Workers Free and D1 Free are the initial runtime and database.
- R2 is optional, not a prerequisite. Do not activate a paid subscription or payment method to enable it.
- Until free object storage is available, retain official source URLs and document metadata; do not store PDF binaries in D1.
- Search uses SQLite FTS5. No paid embeddings, hosted search or AI services.
- Keep usage within free quotas and fail safely rather than incur charges.

## Phase 0 — Source and requirements validation

- Inventory Sikkim Acts, Rules, Regulations, Gazette notifications, circulars and orders.
- Identify official source pages and historical Gazette access.
- Record gaps, duplicate files, scanned PDFs and documents requiring manual verification.
- Confirm metadata fields and legal-status workflow with the intended team.

**Exit criteria:** approved source register, intake checklist and first-priority document list.

## Phase 1 — Application foundation

- Establish SvelteKit 3, Svelte 5, TypeScript, Vite 8 and Tailwind CSS 4.
- Establish the Editorial Warm application shell and responsive navigation.
- Configure Cloudflare Workers and D1; keep R2 unbound until a no-cost activation path is confirmed.
- Add initial database schema and CI quality gates.

**Exit criteria:** application builds for Cloudflare, responsive shell reviewed, schema migration is tracked and CI is green.

## Phase 2 — Document catalogue and provenance

- [x] Add authenticated source and document catalogue APIs.
- [x] Capture source URL, retrieval time, publication date, effective date and issuing authority.
- [x] Add document detail views with provenance and source verification status.
- [x] Add owner/administrator source verification with appended reviewer notes and an audited document metadata editing interface/API.
- [x] Keep original PDFs at their official source URLs; no paid storage or D1 binary storage.
- [x] Prevent duplicate source URLs and duplicate document title/reference/date records.
- [x] Preserve immutable pre-edit metadata snapshots with actor, timestamp and change reason; database triggers reject history updates and deletions.
- [x] Expose authenticated document metadata history for reviewer traceability.
- [x] Commit core catalogue mutations and their audit events atomically with D1 batch operations.

**Exit criteria:** an authorised editor can create a source record, a reviewer can verify its metadata, and readers can access records only after authentication.

## Phase 3 — Search

The local extraction command is documented in `docs/pdf-extraction.md`. It requires Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`) and Tesseract to be installed on the trusted operator's machine. It produces a checksum-bound JSON manifest and does not fetch remote URLs, upload files, or access Cloudflare resources.

- [x] Index title, reference number, subject and page text with D1 FTS5.
- [x] Add keyword, document type and legal-status filters to the search API and UI.
- [x] Return page-level snippets and document/page references.
- [x] Add publication date-range controls to the search UI.
- [x] Add server-side search-result pagination with total match counts.
- [ ] Improve ranking and deduplicate near-identical page hits for larger collections.
- [x] Integrate the local PDF extraction manifest into authenticated document ingestion and D1 page indexing; replace pages atomically and audit each import.
- [x] Add a local extraction pipeline for native PDF text with Tesseract OCR fallback, per-page method labels and SHA-256 source checksum.
- [x] Add per-page extraction provenance columns (source checksum, extractor, version and timestamp) with migration tests.
- [x] Store extracted page text and extraction provenance in D1 within request and page limits.

**Exit criteria:** a verified test corpus produces repeatable, relevant search results with correct document and page references.

## Phase 4 — Legal status and amendment history

- [x] Represent each amending instrument as a separate document record.
- [x] Track publication date separately from effective date.
- [x] Add explicit, audited relationships between legal instruments.
- [x] Separate source verification from legal status; require verified provenance before assigning an operative status.
- [x] Add version-history creation and timeline display with effective dates, status, amendment references and change summaries.
- [ ] Review the full amendment and supersession chain before marking any instrument current.
- [x] Restrict legal-status and operative version decisions to owner/administrator roles, with automated role-matrix tests.

**Exit criteria:** users can trace a principal instrument and its amendment chain without overwriting the original source.

## Phase 5 — Team access and audit

- [x] Validate Access JWT signatures, issuer and audience with JOSE; then check the D1 team-member allowlist.
- [x] Centralise owner, administrator, editor and reader permission policy and enforce it server-side.
- [ ] Configure Cloudflare Access on the Worker using the Free plan only, and stop if setup requires an unacceptable payment commitment.
- [ ] Add member invitation and deactivation workflows (owner-only).
- [x] Atomically audit source creation/verification, document creation/metadata edits, version creation and legal-relationship creation.
- [ ] Audit uploads, downloads and permission changes when those workflows are implemented.
- [ ] Define low-cost backup and recovery procedures.

**Exit criteria:** role tests pass and unauthorised users cannot access document metadata or source records.

## Phase 6 — Quality and release

- Test real source PDFs, OCR accuracy, search ranking and page navigation.
- Complete accessibility, keyboard, mobile and browser checks.
- Review security headers, file validation, request limits and private-data handling.
- Verify database migrations, backup/restore and deployment rollback.
- Deploy only after all release gates pass.

**Exit criteria:** documented acceptance test results, no critical/high security findings, green CI and owner sign-off.

## Out of scope for the initial release

- AI chat or generated legal advice.
- Public self-registration or public document sharing.
- A separate central-law collection.
- Automated legal-status conclusions without human verification.
- Paid document storage, paid OCR, paid search or paid observability.
