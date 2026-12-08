# The Guide

Build an internal, Clockify-style time tracking, project management and workforce analytics app,
fully containerized, from an empty folder to production CI/CD.

## How to use it

1. Read the **Why** at the top of each lesson first.
2. **Type** the code yourself. Don't copy-paste it. Typing is how it sticks.
3. Read the explanation under each snippet *after* typing it, then change something and see what breaks.
4. Run the **Check it works** step. Don't move on until it passes.
5. Commit with the suggested message, then tick the box below.
6. Answer the **Questions** at the end.

Every snippet was run before it was written down. If something fails for you, the difference is
in your setup or a typo, and that's a good bug to hunt. Paste the error to Claude:
*"Phase 1.4, Check it works, here's the log..."*

## Roadmap

Each phase ends with a checkpoint. Confirm it works before the next phase gets written.

### Phase 1: Architecture, Docker environment, database schema
- [x] [00 · Tools and repo setup](00-setup.md)
- [x] [01 · Prettier: automatic code formatting](01-prettier.md)
- [ ] [1.0 · Architecture decisions and the edge cases to know first](phase-1/1.0-architecture.md)
- [x] [1.1 · API skeleton: Fastify, health/readiness, Redis, the worker](phase-1/1.1-api-skeleton.md)
- [x] [1.2 · Web skeleton: React + Vite](phase-1/1.2-web-skeleton.md)
- [x] [1.3 · The complete database schema and migrations](phase-1/1.3-schema.md)
- [x] [1.4 · Docker: Dockerfiles, Compose, Caddy, first boot](phase-1/1.4-docker.md) ← **checkpoint**

### Phase 2: Authentication, RBAC and the core hierarchy
- [x] [2.0 · Design: auth, roles and the edge cases to know first](phase-2/2.0-design.md)
- [x] [2.1 · Shared package, the roles migration, Docker updates](phase-2/2.1-shared-and-migration.md)
- [x] [2.2 · Passwords and sessions](phase-2/2.2-passwords-sessions.md)
- [x] [2.3 · Permissions and the CRUD routes](phase-2/2.3-crud-api.md)
- [x] [2.4 · Login API, wiring it up, the first admin, integration tests](phase-2/2.4-auth-api.md)
- [x] [2.5 · Frontend foundation: router, API client, login, layout](phase-2/2.5-frontend-foundation.md)
- [x] [2.6 · Frontend pages](phase-2/2.6-frontend-pages.md) ← **checkpoint**

**Decided (2026-12-02): roles are `admin | user`.** "Team leader" and "project manager" are per group
(`user_group_members.is_manager`) and per project (`project_members.is_manager`), not global roles.
Migration `0001_simplify_roles` turns the old `project_manager` / `team_manager` values into `user`.

**Decided (2026-12-01): who can edit time entries**

| Role | Own entries | Team members' entries | Anyone's entries |
|---|---|---|---|
| `user` | view + edit | — | — |
| Team manager (`user_group_members.is_manager`) | view + edit | view + **edit** + approve/reject | — |
| `admin` | view + edit | view + edit | view + edit |

Every edit to someone else's entry is written to `audit_logs` (who, what, before/after).
A person in several groups can be edited by the leader of **any** of their groups.
Admins *can* edit anyone's entries but never *have to*: entries count as soon as they're saved.

**Decided (2026-12-01): project assignment.** Admins (and project managers for their own projects)
assign people to projects through `project_members`. A person can be on any number of projects.
Public projects (`is_public`) are open to everyone without assignment.

**Decided (2026-12-01): overlapping entries are allowed** (like Clockify). Saving an overlapping
entry shows a warning naming the entry it overlaps (Phase 3), and the time audit flags all
overlaps (Phase 6).

### Phase 3: Core timekeeping engine
A server-side live timer that survives refreshes and stays in sync across tabs (Redis pub/sub + WebSocket),
manual entries, tags, billable flags, the weekly timesheet grid, and timezone-correct week boundaries.

**Planned lessons (2026-12-07):**
- [ ] [3.0 · Design: time entries and the edge cases to know first](phase-3/3.0-design.md)
- [ ] [3.1 · UI foundation: a Clockify-style app shell and reusable components](phase-3/3.1-ui-foundation.md)
- [ ] [3.2 · Shared entry schemas and the duration parser (`2h`, `1:30`, `1.5`, `90m`), with unit tests](phase-3/3.2-shared-time.md)
- [ ] [3.3 · Time entry API: timer start/stop, manual entries, edit, delete, continue, tags, overlap warnings](phase-3/3.3-entry-api.md)
- [ ] [3.4 · Weeks and time zones: week ranges in the user's zone, the timesheet endpoint, DST tests](phase-3/3.4-weeks-timesheet-api.md)
- [ ] [3.5 · Live sync: WebSocket + Redis pub/sub, so every tab and device sees the timer at once](phase-3/3.5-live-sync.md)
- [ ] [3.6 · Time tracker page: the tracker bar, entries grouped by day, inline edit](phase-3/3.6-tracker-page.md)
- [ ] [3.7 · Timesheet page: the weekly grid](phase-3/3.7-timesheet-page.md) ← **checkpoint**

**3.1 UI foundation** comes before any timer code, so the daily screens are built in the final style.
UI was colleagues' main complaint about Redmine, and the app should feel like Clockify: same layout and
workflow, but our own name and colours.
- App shell: a **left sidebar** in sections (Track: Time tracker, Timesheet · Manage: Projects, Team,
  Clients, Tags), which collapses on narrow screens.
- Reusable components with plain React + CSS (no UI library): `Button`, `Dialog` (native `<dialog>`),
  `Tabs`, `SearchBox`, `ConfirmButton`, loading and empty states, and colour and spacing tokens.
- The existing pages reworked with them: one **Team** page (Members / Groups tabs), Active / Archived
  filter and search on every list, "Create …" buttons that open a dialog, project page tabs
  (Tasks / Members / Settings), and **a confirm step before every delete**.

**Rules for Phase 3 (from decisions already made):**
- **Project and task are optional** for timer and manual entries. Colleagues log everything against a fake
  "development" issue in Redmine because it forces one. The Timesheet needs a project, because its rows are projects.
- A task must belong to the chosen project. You can only log to projects you can see, and archived
  projects, tasks and tags can't be picked for new entries.
- New entries take their `billable` default from the project.
- One running timer per user, enforced by the database's partial unique index. A race between two tabs
  ends in a clean error, never in two timers.
- The server's clock is the truth. The browser only displays `now − startedAt`, corrected for the
  difference between its clock and the server's.
- Stored in UTC. Shown and grouped into days and weeks in the **user's** time zone (`users.timezone`,
  `users.week_start`). An entry that crosses midnight belongs to the day it started, and shows `+1` on its end time.
- Overlaps are saved, and the response names the overlapping entry so the UI can warn.
- Continue (▶) creates a **new** entry with the same description, project, task, tags and billable.

**Decided (2026-12-07):**
- **Start while a timer runs:** the running entry is stopped automatically, at the exact moment the new
  one starts. There's no error, no gap and no overlap.
- **Timesheet cells:** each cell (project/task × day) owns at most one entry with `source = 'timesheet'`,
  which holds the difference. Typing a new total adjusts only that entry. Timer and manual entries are
  never touched, and the cell can't go below the time they already add up to.
- **Editing other people's entries** (team leaders, admins) comes in **Phase 6**, together with the audit
  log, so no such edit is ever unlogged. Phase 3 is your own entries. Admins can read everyone's.
- **Delete:** the entry disappears immediately and a toast offers **Undo** for a few seconds. Undo
  re-creates the entry with the same data and tags.

**Out of scope for Phase 3:** required fields, force timer, the lock date and approvals (Phase 6),
the calendar, favorites, split and bulk edit (Phase 4), and rates (Phase 5).

### Phase 4: Calendar and productivity
Calendar view with drag-and-drop, Pomodoro, idle detection, breaks, bulk edits, entry splitting,
an offline queue, kiosk mode.

### Phase 5: Rates, budgets, expenses, invoicing
Historic rate resolution, budget alerts, forecasting, receipt uploads to S3 storage, rounding,
PDF and recurring invoices generated by the worker.

### Phase 6: Approvals, time off, scheduling, governance
Timesheet approval, time-off requests, capacity scheduling, period locking, time audits, the audit log.

**Decided (2026-12-01): approval flow.** Approval is **optional**, a company setting like Clockify's,
and **never blocks logging time**: every entry counts the moment it's saved. With approval on, a member submits a week. Their team manager **approves** it
or **rejects** it with a reason, and a rejected week goes back to the member to fix and resubmit.
An approved week is read-only for the member. Their manager or an admin can still edit it, and
that edit is audit-logged. Details (decided 2026-12-01, see [Clockify reference](../research/clockify.md) §4-5):
- A leader/admin editing an **approved** week leaves it approved. The week is marked "edited after
  approval" and the change is audit-logged.
- A member adding a **new entry** to an approved week: that entry needs approval (like Clockify), and
  the week shows "partly approved" until it's approved too.
- **Only team leaders approve.** Project managers see their projects' hours but don't approve.
- **Lock date** (`settings.locked_before`): no one but admins can create or change time before it.
  It's for closed payroll months.

This phase adds a `review_note` column (the rejection reason) to
`timesheet_approvals`, plus `approval_enabled` and `approval_period` (weekly by default) to `settings`,
through a new migration.

**Decided (2026-12-01): readable audit log.** Admins see every change, and team leaders see changes
to their group members' entries. Each change is shown as a sentence, not raw JSON, e.g. *"Marko
changed Ana's entry on Mon 1 Dec: 10:00–11:00 → 10:00–11:30, project Backend → Frontend"*, with
filters by person, date and who made the change. This phase adds a `subject_user_id` column
(whose data was changed) to `audit_logs`, so "changes to my team's entries" is a fast query.

### Phase 7: Dashboards, reports, exports, webhooks, production CI/CD
Dashboards, reports (summary, detailed, weekly, attendance, expenses), CSV/PDF/Excel export,
public REST API + webhooks, `docker-compose.prod.yml`, GitHub Actions to build, test, publish and deploy, backups.
