# StillLex architecture

## Product boundary

StillLex is a private team workspace for researching and maintaining Sikkim's liquor-regulatory legal material. The initial product is a searchable reference library, not a legal-advice chatbot.

- Jurisdiction: Sikkim, India.
- Initial collection: State Acts, Rules, Regulations, amendments, Gazette notifications, circulars, orders and departmental instructions.
- Access: invitation/allowlist-based team access; no public self-registration.
- AI scope: search only. Do not generate legal conclusions or citations.
- Document authority: original source files and their provenance remain authoritative.

## Application stack

- SvelteKit 3, Svelte 5, TypeScript and Vite 8.
- Cloudflare Workers for the application runtime.
- Cloudflare D1 for document metadata, team membership, audit events and search records.
- Cloudflare R2 for original PDFs and derived text/OCR artefacts.
- SQLite FTS5 for initial full-text search.
- Tailwind CSS 4 with a project-owned Editorial Warm design layer.

## Trust and provenance

Every imported or uploaded document must have a source record. Preserve the source URL, retrieval timestamp, checksum, publication date, effective date, issuing authority and verification status where available. Publication date and effective date are separate fields.

Never replace an original Act or Rule when an amendment is received. Store the amending instrument as a separate document and create explicit relationships/version records. Do not label a document current until its status has been checked against authoritative material.

OCR output is a search aid, not the authoritative legal text. Keep the original PDF and record extraction method and confidence. A failed extraction must not discard the source file.

## Access model

- Owner: full control, including membership and system settings.
- Administrator: manage documents, sources and team members.
- Editor: upload, classify, correct metadata and submit verification.
- Reader: search, read and download permitted documents; manage own bookmarks.

Enforce authorization server-side on every document and storage operation. Hiding UI controls is not an access-control boundary. Keep private R2 objects inaccessible through public bucket URLs.

## Initial data model

See `../migrations/0001_initial.sql` for the first D1 migration. Core entities are source records, documents, document versions, extracted pages, FTS index rows, team members, bookmarks and audit events.

## Delivery phases

1. Source inventory and requirements validation.
2. Application foundation, design system and deployment configuration.
3. Document repository and private upload pipeline.
4. Full-text search, filters and page-level result navigation.
5. Legal status, amendment and version relationships.
6. Team access, audit trail and backups.
7. Accessibility, security, performance and deployment verification.

## Deployment prerequisites

Before deploying, create the Cloudflare D1 database and R2 bucket, replace the placeholder D1 database ID in `wrangler.jsonc`, configure the team's authentication/identity provider, and set secrets through Wrangler or the Cloudflare dashboard. Never commit `.dev.vars`, `.env` files, API tokens or production documents.
