# The Guide

Build a time tracker from an empty folder to a deployed, CI-tested Docker stack.

## How to use it

1. Open a lesson and read the **Why** section first.
2. **Type** the code yourself. Don't copy-paste it. Typing is how it sticks.
3. Read the explanation under each snippet *after* typing it, then change something and see what breaks.
4. Run the **Check it works** step. Don't move on until it passes.
5. Commit with the suggested message, then tick the box below.
6. Answer the **Questions** at the end out loud (or to Claude). If you can't, re-read.

Stuck? Ask Claude: *"I'm on lesson 03, step 2, here's my error..."*. It will explain, not just fix.

## Roadmap

### Part 1: Backend foundations
- [ ] [00 · Tools and repo setup](00-setup.md)
- [ ] [01 · PostgreSQL in Docker](01-postgres-docker.md)
- [ ] [02 · API skeleton: Fastify, a health route, the first test](02-api-skeleton.md)
- [ ] [03 · Database schema and migrations with Drizzle](03-schema-migrations.md)

### Part 2: Backend features
- [ ] 04 · Auth: register / login, password hashing with `node:crypto` scrypt, session cookies
- [ ] 05 · Clients and projects: CRUD and input validation
- [ ] 06 · Time entries: start/stop timer, manual entries, edit rules, integration tests against a real DB
- [ ] 07 · Reports: grouping with SQL, weekly totals, CSV export
- [ ] 08 · Roles: what admins can do vs members

### Part 3: Frontend
- [ ] 09 · React + Vite skeleton, routing, a typed API client
- [ ] 10 · Login page and auth state
- [ ] 11 · The timer bar and today's entries
- [ ] 12 · Weekly timesheet and manual entry
- [ ] 13 · Reports page and CSV download

### Part 4: DevOps
- [ ] 14 · Dockerfile for the API (multi-stage, non-root, healthcheck)
- [ ] 15 · Dockerfile for the web app (build with Vite, serve with nginx, `/api` reverse proxy)
- [ ] 16 · The whole stack in `compose.yaml`: migrations on start, volumes, env
- [ ] 17 · GitHub Actions CI: typecheck, test with a Postgres service, build images
- [ ] 18 · Publish images to GHCR and deploy to a server (+ database backups)

### Part 5: Make the office switch
- [ ] 19 · Import from Redmine (REST API) and Clockify (CSV)
- [ ] 20 · Polish from real user feedback

Lessons 04+ are written as you reach them, so they can build on how *your* code actually turned out.
