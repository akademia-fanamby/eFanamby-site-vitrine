<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Contexte e-Fanamby

Vitrine Next.js multilingue, avec un backend local Node et PostgreSQL 16. `backend/db/base/` contient le schéma initial et les contrôles des vues. La configuration du backend de démonstration est décrite dans `backend/README.md`.

## Commandes du dépôt

- `npm run verify` et `npm run build` vérifient la vitrine.
- `npm run test:e2e` lance la recette navigateur.
- `npm --prefix backend run db:check` exécute la recette SQL sur une base de test.
