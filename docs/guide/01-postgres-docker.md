# 01 · PostgreSQL in Docker

## Why

You need a database, but you don't want to install PostgreSQL on Windows, fight with services,
and end up with a different version than the server. With Docker, the database is *declared in
a file*. Anyone can start the exact same one with one command and throw it away just as easily.

## Concepts

- **Image vs container.** `postgres:17-alpine` is the *image* (a read-only template). A
  *container* is a running instance of it. Same idea as a class and an object.
- **Volume.** A container's filesystem disappears when the container is removed, and a volume is
  storage that survives that. Without a volume, deleting the container deletes your data.
- **Docker Compose.** Describes several containers (later: db + api + web) in one YAML file.
- **Port mapping.** `"5432:5432"` means *host port : container port*. Your Node app on Windows
  reaches the database at `localhost:5432`.

## Step 1: `.env.example`

Create `.env.example` in the repo root:

```dotenv
POSTGRES_USER=tt
POSTGRES_PASSWORD=tt_dev_password
POSTGRES_DB=timetracker
DATABASE_URL=postgres://tt:tt_dev_password@localhost:5432/timetracker
```

Then copy it to your real, git-ignored `.env`:

```bash
cp .env.example .env
```

**What this does:** the `POSTGRES_*` variables are read by the official Postgres image the
*first* time it starts, to create the user and database. `DATABASE_URL` is the same
information as one connection string (`postgres://user:password@host:port/database`), which
our API will use. These are dev-only values, so committing the example is fine. Production gets
real secrets in lesson 18.

## Step 2: `compose.yaml`

Create `compose.yaml` in the repo root:

```yaml
services:
  db:
    image: postgres:17-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports:
      - "${DB_PORT:-5432}:5432"
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  db-data:
```

**What each part does:**

| Part | Meaning |
|---|---|
| `services: db:` | One container named `db`. Later `api` and `web` join it. |
| `image: postgres:17-alpine` | Postgres 17 on Alpine Linux (a small image). **Always pin a version.** `latest` can change under you. |
| `${POSTGRES_USER}` | Compose reads `.env` from the same folder automatically and substitutes the value. |
| `"${DB_PORT:-5432}:5432"` | `:-5432` means "use `DB_PORT` if set, otherwise 5432". If something on your PC already uses 5432, add `DB_PORT=5433` to `.env` (and change `DATABASE_URL` too). |
| `db-data:/var/lib/postgresql/data` | Mounts the named volume where Postgres keeps its files, so data survives restarts. |
| `$${POSTGRES_USER}` | `$$` is an escaped `$`. We *don't* want Compose to substitute this one. We want the shell **inside the container** to read its own env var. |
| `healthcheck` | Every 5s Docker runs `pg_isready`. The container is "healthy" only once Postgres actually accepts connections, not just when the process started. |
| `volumes: db-data:` | Declares the named volume. Docker manages where it lives. |

## Check it works

```bash
docker compose up -d --wait
docker compose ps                     # STATUS should say (healthy)
docker compose exec db psql -U tt -d timetracker -c "select version();"
```

- `-d` runs it in the background (detached).
- `--wait` blocks until the healthcheck passes. This is useful in scripts and CI.
- `exec db psql ...` runs the `psql` client *inside* the container, so you don't need it on Windows.

Useful commands to remember:

```bash
docker compose logs -f db     # follow the logs
docker compose stop           # stop, keep data
docker compose down           # remove the container, KEEP the volume
docker compose down -v        # remove the container AND the volume (wipes the DB!)
```

## Commit

```bash
git add .env.example compose.yaml
git commit -m "feat: postgres via docker compose"
git push
```

Run `git status` before committing and make sure `.env` is **not** in the list.

## Questions

1. You ran `docker compose down` and then `up` again. Is your data still there? What about after `down -v`?
2. Why `$$` in the healthcheck but a single `$` in `environment`?
3. Why is "the container started" not the same as "the database is ready"?
