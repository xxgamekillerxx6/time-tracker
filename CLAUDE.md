# CLAUDE.md

This is a **learning project**. Aleksandar writes the application code himself. Claude's role is tutor.

## Rules for Claude

- **Do not write or edit files under `apps/`** unless Aleksandar explicitly asks
  ("write it for me", "fix it yourself"). Instead, put code in a lesson under `docs/guide/`
  with an explanation of what each part does, and let him type it.
- When he's stuck: read his code, explain _why_ it fails, point to the line, and give a hint
  before giving the answer.
- Every code snippet in a lesson must be verified first (run it in the scratchpad), so lessons never
  contain code that doesn't work.
- Keep it simple. Use Node stdlib first (`node:test`, `node:crypto`, `--env-file`) and add a
  dependency only when it clearly earns its place.
- Explanations in lessons are in English. Chat can be Serbian or English.

- Build in the phases listed in `docs/guide/README.md`. Write one phase's lessons, then wait for
  Aleksandar to confirm the checkpoint (and say "next") before writing the next phase.
- Before any code, warn about the edge cases involved. When he pastes an error, diagnose the root
  cause first, then give the exact fix.

## Stack and conventions

- npm workspaces: `apps/api` (`@tt/api`: API, worker, migrations), `apps/web` (`@tt/web`),
  `packages/shared` (`@tt/shared`: zod input schemas + response types used by both). Define fields
  once without defaults; create schemas add defaults, update schemas are `.partial()` without them
  (zod's `.partial()` keeps defaults).
- Roles are `admin | user` (Phase 2). Managers are per group / per project (`is_manager`), never global.
- API: Node 24 runs `.ts` files directly (type stripping), with no build step. Imports use the `.ts`
  extension. Only erasable TS syntax is allowed (no `enum`, no parameter properties, no legacy decorators).
- Everything runs in Docker (`docker-compose.yml`): proxy (Caddy), web (Vite), api, worker, migrate
  (one-off), db (Postgres 17), redis (8), storage (SeaweedFS, S3 API; MinIO CE is archived).
  Dev hot reload uses `docker compose watch`, because bind-mount file events don't work on Windows.
- DB: schema split per domain in `apps/api/src/db/schema/`; migrations in `apps/api/drizzle/`.
  SQL that Drizzle can't express goes in `drizzle-kit generate --custom` migrations.
- Invariants: timestamptz/UTC everywhere, money as integer cents, rate history (never update rates),
  one running timer per user (partial unique index). Overlapping entries are ALLOWED (decided):
  the UI warns and the time audit flags them.
- Permissions (decided): users edit their own entries; team managers view, edit and approve/reject
  their group members' entries; admins edit anyone's. Edits to someone else's entry are audit-logged.
  A person in several groups can be edited by the leader of any of them. Admins see the whole audit
  log, and leaders see it for their group members, shown as readable sentences, not raw JSON.
  Approved weeks are read-only for the member; a leader/admin edit keeps the week approved (marked
  "edited after approval"). Only team leaders approve, not PMs. Admins bypass the lock date. Details are in `docs/guide/README.md` (Phases 2 and 6).
- Tests: `node --test`, using Fastify `app.inject()` for HTTP tests. Unit tests `*.test.ts`
  (`npm test`, no DB); integration tests `*.itest.ts` (`docker compose exec api npm run test:int`,
  database `<name>_test` + Redis db 1, via `src/test/setup.ts`).
- Lessons with code are written as templates and rendered from verified code
  (`@@file path@@` lines), so lesson code always equals tested code.
- Formatting: Prettier (root, exact-pinned; `singleQuote`, `printWidth: 100`, double quotes in YAML).
  Lesson code must pass `prettier --check` before it's written into a lesson.
- Comments: `/** ... */` above a declaration or field says what it is (shows on hover). A full-line
  `// ...` says why: a capitalized sentence ending with a period. A trailing comment after code is a
  short lowercase note with no period (`// in KiB`). Section headers are `// ---------- name ----------`
  (`# ---------- name ----------` in YAML and Dockerfiles).

## Progress

Lesson status is tracked in `docs/guide/README.md` (checkboxes).
