# StillLex

**Every Regulation. One Knowledge Base.**

StillLex is a private-team legal and regulatory knowledge repository for Sikkim's liquor-regulatory framework. It organises Acts, Rules, amendments, Gazette notifications, circulars and departmental orders in one searchable workspace.

## Product decisions

- **Coverage:** Sikkim State legal and departmental material
- **Access:** Private team application with role-based permissions; no public registration
- **Initial AI scope:** Search only; no AI-generated legal opinions or answers
- **Format:** Responsive web application
- **Design direction:** Editorial Warm — warm ivory surfaces, ink typography and restrained bronze accents

## Zero-budget operating policy

This project has no allocated funding. All implementation and deployment decisions must stay within free-tier allowances and use open-source software.

- Cloudflare Workers Free for application hosting.
- Cloudflare D1 Free for structured metadata and SQLite FTS5 search.
- R2 is optional and is not configured. Do not activate a paid plan, add-on or payment commitment to enable it.
- Until a no-cost private file-storage option is available, catalogue official document URLs and metadata; do not store PDF binaries in D1.
- No paid AI, OCR, search, identity, observability or custom-domain services.

## Technology

- SvelteKit 3, Svelte 5 and TypeScript
- Vite 8 and Tailwind CSS 4
- Cloudflare Workers and D1
- SQLite FTS5 for full-text search

## Current implementation status

- Responsive Editorial Warm application shell is in place.
- Free-tier D1 database `stilllex-db` is provisioned in APAC.
- Initial schema and FTS maintenance migrations are applied and tracked.
- Authenticated FTS5 search endpoint and search interface are implemented.
- Source register, source verification, document catalogue, audited metadata editing, document detail and amendment-link workflows are implemented.
- Search interface includes keyword, type, legal-status and publication date-range filters with paginated results.
- Source verification records reviewer notes; document version history can be recorded and reviewed.
- Migration `0004_document_relationships.sql` is applied and recorded in D1.
- Access JWT validation and D1 team allowlisting are implemented; the Access application still needs to be enabled and configured.
- No production deployment has been performed.
- No official legal source documents have been imported yet.

## Development

Requirements: Node.js 22.23.5 and npm 10.9.9 (see `.node-version` and `packageManager` in `package.json`).

```sh
npm ci
npm run dev
npm run check
npm run build
```

## Legal-source integrity

No legal source documents are bundled in this repository. Every catalogue record must preserve its official source URL, retrieval date, publication date, effective date, issuing authority and verification status where available. OCR text is a search aid, not authoritative legal text. Do not mark an instrument current until its amendment and supersession history has been reviewed.

## Security

The GitHub repository is currently public. Do not commit confidential records, original legal documents intended for private use, credentials, environment files or private team data. Authentication and server-side role enforcement must be completed before any real legal records are made available.
