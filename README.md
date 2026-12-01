# StillLex

**Every Regulation. One Knowledge Base.**

StillLex is a private-team legal and regulatory knowledge repository for Sikkim's liquor-regulatory framework. It is designed to organise Acts, Rules, amendments, Gazette notifications, circulars and departmental orders in one searchable workspace.

## Product decisions

- **Coverage:** Sikkim State legal and departmental material
- **Access:** Private team application with role-based permissions; no public registration
- **Initial AI scope:** Search only; no AI-generated legal opinions or answers
- **Format:** Responsive web application
- **Design direction:** Editorial Warm — warm ivory surfaces, ink typography and restrained bronze accents

## Planned technology

- SvelteKit 3, Svelte 5 and TypeScript
- Cloudflare Workers
- Cloudflare D1 for structured metadata and search indexing
- Cloudflare R2 for original documents and extracted assets
- Full-text search with SQLite FTS5

## Project status

The repository has been initialized. Phase 0 (source inventory and requirements validation) and Phase 1 (application foundation) are next. No legal source documents are bundled in this repository; production source files must be stored in private application storage with provenance and access controls.

## Development

The application scaffold and exact setup commands will be documented as the foundation is added.

## Security note

The GitHub repository is currently public. Do not commit confidential records, uploaded legal documents, credentials, environment files, or private team data here. Application access controls and private document storage are separate from repository visibility.
