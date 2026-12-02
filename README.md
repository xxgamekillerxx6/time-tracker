# Time Tracker

An internal, self-hosted time tracking, project management and workforce analytics app, modeled on
Clockify and built for one company's internal use. It's built from scratch as a **full-stack + DevOps
learning project**.

The office went from Clockify to Redmine, and everyone complains that logging time in Redmine is
slow. This app aims to be the best of both: press start, do the work, press stop. It also covers
the timesheets, approvals, invoicing and reports a company needs around that.

> I write every line of the app myself, following the step-by-step guide in
> [`docs/guide/`](docs/guide/README.md). Each lesson shows the code _and_ explains why and what each part does.

## Architecture

```
browser ──► proxy (Caddy) ──► /api/* ──► api (Fastify) ──► Postgres · Redis · S3 storage
                         └──► /*     ──► web (React/Vite)
                              worker (BullMQ) ◄── Redis queue        migrate (runs once, then exits)
```

| Layer                   | Choice                                                    |
| ----------------------- | --------------------------------------------------------- |
| Frontend                | React 19 + Vite + TypeScript                              |
| API                     | Node.js 24 (runs `.ts` directly) + Fastify                |
| Database                | PostgreSQL 17 + Drizzle ORM (versioned SQL migrations)    |
| Cache / queue / pub-sub | Redis 8 + BullMQ worker                                   |
| Object storage          | SeaweedFS (S3-compatible)                                 |
| Reverse proxy           | Caddy (automatic HTTPS in production)                     |
| DevOps                  | Docker multi-stage builds, Docker Compose, GitHub Actions |

Why each choice, and the edge cases they handle (time zones, overlapping entries, timer persistence,
container networking, volumes): [docs/guide/phase-1/1.0-architecture.md](docs/guide/phase-1/1.0-architecture.md).

## Roadmap

1. Architecture, Docker environment, database schema ✅
2. **Authentication, RBAC, clients/projects/tasks/tags** ← in progress
3. Live timer, manual entries, weekly timesheet
4. Calendar, Pomodoro, idle detection, kiosk mode
5. Rates, budgets, expenses, invoicing
6. Approvals, time off, scheduling, audit log
7. Dashboards, reports, exports, webhooks, production CI/CD

## Quick start

Needs Docker Desktop and Node 24. Works once Phase 1 is done.

```bash
cp .env.example .env
npm install
docker compose up -d --build --wait
open http://localhost:8080
docker compose watch          # hot reload while you code
```

## Why not just use an existing tool?

For the office itself, [solidtime](https://github.com/solidtime-io/solidtime) or
[Kimai](https://www.kimai.org) would solve the problem today. See
[docs/research/open-source-alternatives.md](docs/research/open-source-alternatives.md).
This repo exists to learn every layer by building one.

## License

MIT
