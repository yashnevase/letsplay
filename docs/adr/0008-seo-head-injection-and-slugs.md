# ADR 0008: SEO through slugs and server-side head injection

- Status: accepted (foundation — Codex must verify against code before the first release and amend via a new ADR)
- Date: 2026-12-01
- Model/effort used to analyse: (fill when verified)

## Context
Public pages must be shareable and indexable without adopting an SSR framework.

## Options considered
Next.js SSR; prerender; SPA + head injection.

## Decision
V1 uses stable, immutable public slugs and server-injected metadata. Editable slugs, `slug_history`, and 301 redirects ship in v1.1. Serve title, Open Graph, and JSON-LD metadata for public routes, a sitemap and robots file, and `noindex` on admin and private routes.

## Consequences
Good crawlability and social previews cheaply. Debt: content below the fold is client-rendered. Revisit if organic traffic becomes a goal.

## Verification
Chromium verified route-specific titles and Open Graph metadata on a guest venue journey. It also verified the sitemap index, exclusion of pending venues, and noindex on admin, account, and checkout routes. The head renderer test checks escaping in HTML and JSON-LD.
