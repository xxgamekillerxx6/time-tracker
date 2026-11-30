# Time Tracker

A self-hosted time-tracking app for a small dev office, built from scratch as a
**full-stack + DevOps learning project**.

The office went from Clockify to Redmine, and everyone complains that logging time in
Redmine is slow. This app does one thing well: **press start, do the work, press stop**.

> I write every line of the app myself while following the step-by-step guide in
> [`docs/guide/`](docs/guide/README.md). Each lesson shows the code *and* explains what
> each part does.

## Features (MVP)

- ⏱️ One-click running timer (only one per person, enforced by the database)
- ✍️ Manual entries for forgotten time
- 📅 Weekly timesheet
- 🗂️ Clients and projects, billable / non-billable
- 📊 Reports: hours per project / person / week, CSV export
- 🔐 Accounts with admin / member roles

## Stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js 24 + TypeScript + [Fastify](https://fastify.dev) | Node runs `.ts` directly (no build step), and Fastify is fast and explicit |
| Database | PostgreSQL 17 + [Drizzle ORM](https://orm.drizzle.team) | Type-safe SQL that still *looks* like SQL, plus versioned migrations |
| Frontend | React + Vite + TypeScript | The industry default, with fast dev feedback |
| Tests | `node:test` + Fastify `inject()` | Built into Node, nothing extra to install |
| DevOps | Docker, Docker Compose, GitHub Actions, GHCR | The whole system starts with one command, and CI runs on every push |

## Project layout

```
apps/
  api/        Fastify REST API (TypeScript)
  web/        React SPA (Vite)
docs/
  guide/      step-by-step lessons — start here
  research/   open-source alternatives we looked at
compose.yaml  local stack (Postgres now; api + web later)
```

## Quick start

Works once lessons 00–03 are done:

```bash
cp .env.example .env
docker compose up -d --wait     # Postgres
npm install
npm run db:migrate -w @tt/api
npm run dev -w @tt/api          # http://localhost:3000/health
```

## Why not just use an existing tool?

For the office itself, [solidtime](https://github.com/solidtime-io/solidtime) or
[Kimai](https://www.kimai.org) would solve the problem today. See
[docs/research/open-source-alternatives.md](docs/research/open-source-alternatives.md).
This repo exists to learn every layer by building one.

## License

MIT
