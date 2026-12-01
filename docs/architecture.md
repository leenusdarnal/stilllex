# StillLex architecture

## Product boundary

StillLex is a private team workspace for researching and maintaining Sikkim's liquor-regulatory legal material. The initial product is a searchable reference library, not a legal-advice chatbot.

- Jurisdiction: Sikkim, India.
- Initial collection: State Acts, Rules, Regulations, amendments, Gazette notifications, circulars, orders and departmental instructions.
- Access: allowlisted team access; no public self-registration.
- AI scope: search only. Do not generate legal conclusions or citations.
- Document authority: original government sources and their provenance remain authoritative.

## Zero-budget operating model

The project has no allocated funding. All design and deployment decisions must use free-tier infrastructure and open-source software.

- Cloudflare Workers Free hosts the application.
- Cloudflare D1 Free stores metadata, team membership, audit events, extracted text and FTS5 indexes.
- R2 is optional and is not configured. Do not activate it if doing so requires a paid plan, payment commitment or paid add-on.
- Until free private object storage is available, catalogue official document URLs and metadata; do not store PDF binaries in D1.
- SQLite FTS5 provides search without a paid search service, embedding API or AI provider.
- No custom-domain purchase, paid identity provider, paid OCR, or paid observability service.
- Design request, storage and query limits to stay within free allowances and fail safely rather than incur charges.

## Application stack

- SvelteKit 3, Svelte 5, TypeScript and Vite 8.
- Cloudflare Workers for the application runtime.
- Cloudflare D1 for document metadata, team membership, audit events and search records.
- SQLite FTS5 for full-text search.
- Tailwind CSS 4 with a project-owned Editorial Warm design layer.

## Trust and provenance

Every catalogue record must have a source record. Preserve the source URL, retrieval timestamp, checksum where available, publication date, effective date, issuing authority and verification status. Publication date and effective date are separate fields.

Never replace an original Act or Rule when an amendment is received. Store the amending instrument as a separate document and create explicit relationships/version records. Do not label a document current until its status has been checked against authoritative material.

OCR output is a search aid, not the authoritative legal text. Keep extraction method and confidence with page-level text. An extraction failure must not discard source metadata or the official source URL.

## Access model

- Owner: full control, including membership and system settings.
- Administrator: manage documents, sources and team members.
- Editor: create catalogue records, classify, correct metadata and submit verification.
- Reader: search, read permitted records and manage own bookmarks.

Enforce authorization server-side on every catalogue, search and document operation. Hiding UI controls is not an access-control boundary. The search and catalogue APIs require an authenticated user and return 401 until Cloudflare Access is enabled and configured for the Worker.

## Initial data model

See `../migrations/0001_initial.sql` for the initial D1 schema. Migrations `0002` and `0003` maintain the FTS5 index when document metadata and page text change. Migration `0004_document_relationships.sql` stores explicit links between legal instruments. Core entities are source records, documents, document versions, extracted pages, FTS index rows, document relationships, team members, bookmarks and audit events.

## Implemented application workflows

- Authenticated source register with official HTTPS domain validation.
- Owner/administrator source verification and rejection workflow with audit events.
- Document catalogue creation, listing, detail view and metadata update APIs.
- FTS5 search API and responsive search results interface.
- Explicit document relationships for amendments, repeals, supersession, corrections and related instruments.
- Owner/administrator legal-status control that requires verified source provenance before operative status can be assigned.

## Delivery phases

1. Source inventory and requirements validation.
2. Application foundation and free-tier deployment configuration.
3. Team authentication and server-side role enforcement.
4. Document catalogue and provenance workflow.
5. Full-text search, filters and page-level result navigation.
6. Legal status, amendment and version relationships.
7. Accessibility, security, performance and deployment verification.

## Deployment prerequisites

D1 is provisioned and migrations are applied. Before any deployment, implement and verify authentication, configure only free-tier-compatible secrets and confirm that no paid product or billing commitment is enabled. R2 is not a deployment prerequisite. Never commit `.dev.vars`, `.env` files, API tokens, credentials or confidential departmental documents.
