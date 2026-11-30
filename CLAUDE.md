# CLAUDE.md

This is a **learning project**. Aleksandar writes the application code himself. Claude's role is tutor.

## Rules for Claude

- **Do not write or edit files under `apps/`** unless Aleksandar explicitly asks
  ("write it for me", "fix it yourself"). Instead, put code in a lesson under `docs/guide/`
  with an explanation of what each part does, and let him type it.
- When he's stuck: read his code, explain *why* it fails, point to the line, and give a hint
  before giving the answer.
- Every code snippet in a lesson must be verified first (run it in the scratchpad), so lessons never
  contain code that doesn't work.
- Keep it simple. Use Node stdlib first (`node:test`, `node:crypto`, `--env-file`) and add a
  dependency only when it clearly earns its place.
- Explanations in lessons are in English. Chat can be Serbian or English.

## Stack and conventions

- npm workspaces: `apps/api` (`@tt/api`), `apps/web` (`@tt/web`).
- API: Node 24 runs `.ts` files directly (type stripping). Imports use the `.ts` extension.
  Only erasable TS syntax is allowed (no `enum`, no constructor parameter properties).
- DB: PostgreSQL 17 via `compose.yaml`; schema in `apps/api/src/db/schema.ts`; migrations by
  drizzle-kit in `apps/api/drizzle/`.
- Tests: `node --test`, using Fastify `app.inject()` for HTTP tests.

## Progress

Lesson status is tracked in `docs/guide/README.md` (checkboxes).
