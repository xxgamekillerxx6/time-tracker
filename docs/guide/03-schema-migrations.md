# 03 · Database schema and migrations with Drizzle

## Why

The schema is the heart of the app. If the database itself refuses bad data, like two running
timers or an entry that ends before it starts, then no bug in the API or frontend can create it.

## Concepts

- **ORM / query builder.** Drizzle lets you define tables in TypeScript and write queries that
  are type-checked against those tables. It stays close to SQL, so what you learn carries over.
- **Migration.** A versioned SQL file that moves the database from schema version N to N+1.
  Migrations are committed to git and applied in order on every environment (your PC, CI,
  production), so all of them end up identical.
- **Constraint.** A rule enforced by Postgres itself: `NOT NULL`, `UNIQUE`, `FOREIGN KEY`, `CHECK`.

## The data model

```
users ──< time_entries >── projects >── clients
```

- A **user** has many time entries.
- A **time entry** belongs to one user and *optionally* to a project.
- A **project** *optionally* belongs to a client (internal projects have none).
- A **running timer** is simply a time entry with `ended_at = NULL`. There's no separate table.

## Step 1: Install

From the repo root:

```bash
npm install drizzle-orm postgres -w @tt/api
npm install -D drizzle-kit -w @tt/api
```

- `drizzle-orm`: the query builder (runtime).
- `postgres`: the actual Postgres driver (the network connection).
- `drizzle-kit`: the CLI that generates and applies migrations (dev only).

Add two scripts to `apps/api/package.json`:

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate"
```

## Step 2: The schema

Create `apps/api/src/db/schema.ts`:

```ts
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['admin', 'member']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull().default('member'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

- `pgTable('users', {...})`: the first argument is the SQL table name. Each key is the TS
  property name and the string inside is the SQL column name. We use `camelCase` in TS and
  `snake_case` in SQL, which is the convention for each.
- `uuid().primaryKey().defaultRandom()`: random UUIDs instead of 1, 2, 3, so IDs can't be
  guessed (`/users/2`) and can be generated anywhere.
- `.unique()` on email: the DB rejects a second account with the same email.
- `passwordHash`: we **never** store passwords, only a hash (lesson 04).
- `pgEnum`: a Postgres type that only allows `'admin'` or `'member'`.
- `timestamp(..., { withTimezone: true })`: **always** use `timestamptz` for real moments in
  time. Postgres stores UTC and converts on the way out, so the office in CET and a server in
  UTC agree.

Continue in the same file:

```ts
export const clients = pgTable('clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  archived: boolean('archived').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  clientId: uuid('client_id').references(() => clients.id),
  name: text('name').notNull(),
  color: text('color').notNull().default('#3b82f6'),
  billable: boolean('billable').notNull().default(true),
  archived: boolean('archived').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

- `.references(() => clients.id)` creates a **foreign key**: `client_id` must point to a real
  client (or be NULL, since it has no `.notNull()`). The arrow function lets tables reference
  each other regardless of the order they're declared in.
- `archived` instead of deleting: old time entries still point at the project, so you hide it
  rather than delete it.

And the most important table:

```ts
export const timeEntries = pgTable(
  'time_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id),
    description: text('description').notNull().default(''),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    billable: boolean('billable').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('time_entries_user_started_idx').on(t.userId, t.startedAt),
    uniqueIndex('one_running_timer_per_user')
      .on(t.userId)
      .where(sql`${t.endedAt} is null`),
    check('ended_after_started', sql`${t.endedAt} is null or ${t.endedAt} > ${t.startedAt}`),
  ],
);
```

- `onDelete: 'cascade'`: deleting a user deletes their entries. For `projectId` there's no
  cascade, so Postgres *refuses* to delete a project that still has entries. That's exactly why
  we archive instead.
- `endedAt` has no `.notNull()`. **NULL means "still running".**
- The third argument `(t) => [...]` declares table-level rules:
  - **`index(...).on(userId, startedAt)`**: almost every query is "this user's entries in this
    date range". The index makes that fast instead of scanning the whole table.
  - **`uniqueIndex(...).on(userId).where(endedAt is null)`**: a *partial unique index*. Among
    rows where `ended_at IS NULL`, each `user_id` may appear only once. **One running timer per
    user is guaranteed by the database**, even if two browser tabs press Start at the same
    millisecond.
  - **`check(...)`**: an entry can't end before (or exactly when) it starts.

## Step 3: Drizzle config

Create `apps/api/drizzle.config.ts`:

```ts
import { defineConfig } from 'drizzle-kit';

process.loadEnvFile('../../.env');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

- `process.loadEnvFile(...)`: built into Node. drizzle-kit is a separate CLI, so it doesn't get
  our `--env-file` flag and has to load `.env` itself.
- `out: './drizzle'`: where migration SQL files are written. **These get committed.**
- `!` (non-null assertion) tells TS "trust me, this is set". Use it sparingly. In the next file we
  check properly instead.

## Step 4: The DB client

Create `apps/api/src/db/client.ts` (it gets used from lesson 04):

```ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

export const sqlClient = postgres(url);
export const db = drizzle(sqlClient, { schema });
```

- **Fail fast.** If the env var is missing, crash at startup with a clear message, not on the
  first request with a cryptic one.
- `sqlClient` is exported so tests and shutdown code can close the connection pool (`sqlClient.end()`).

## Step 5: Generate and apply the migration

Make sure the database is up (`docker compose up -d --wait`), then from the repo root:

```bash
npm run db:generate -w @tt/api -- --name init
npm run db:migrate -w @tt/api
```

Open `apps/api/drizzle/0000_init.sql` and **read it**. That's the real SQL Drizzle wrote from
your TypeScript. Find the `CREATE UNIQUE INDEX ... WHERE` line.

## Check it works

```bash
docker compose exec db psql -U tt -d timetracker -c "\dt"
docker compose exec db psql -U tt -d timetracker -c "\d time_entries"
```

`\d time_entries` should list `one_running_timer_per_user` and the `ended_after_started` check.

**Prove the DB protects you:** start two timers for the same user.

```bash
docker compose exec db psql -U tt -d timetracker \
  -c "insert into users (email, name, password_hash) values ('aco@test.local', 'Aco', 'x');" \
  -c "insert into time_entries (user_id, started_at) select id, now() from users;" \
  -c "insert into time_entries (user_id, started_at) select id, now() from users;"
```

The second insert must fail with
`duplicate key value violates unique constraint "one_running_timer_per_user"`.
Now try an entry where `ended_at` is *before* `started_at` and watch the check constraint reject it.

Clean up the test data:

```bash
docker compose exec db psql -U tt -d timetracker -c "delete from users;"
```

(The cascade deletes the entries too.)

## Commit

```bash
git add apps/api package-lock.json
git commit -m "feat(api): schema for users, clients, projects, time entries"
git push
```

## Questions

1. Why is a running timer `ended_at IS NULL` instead of a separate `running_timers` table?
2. The API will also check "you already have a timer running". Why keep the DB constraint too?
3. You need to add a `tasks` table next month. Do you edit `0000_init.sql`? (No. Why not, and what do you do instead?)
4. Why `timestamptz` and not `timestamp`?
