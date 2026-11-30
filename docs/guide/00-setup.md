# 00 · Tools and repo setup

## Why

Before writing any feature you need the right tools, a repo that's already on GitHub (every step
saved and visible), and a monorepo layout that fits a backend, a frontend and infrastructure.

## Concepts

- **Monorepo.** API, web app and Docker config live in one git repo. One clone, one PR can
  change an API response *and* the UI that reads it, and one CI pipeline covers both.
- **npm workspaces.** npm's built-in monorepo support. Every folder under `apps/` is its own package
  with its own `package.json`, but there's **one** `package-lock.json` at the root, so every
  environment installs exactly the same versions.

## Step 1: Check your tools

```bash
node -v                # v24.x: Node 24 runs TypeScript files directly
npm -v
docker --version
docker compose version # v2.22+ needed for `docker compose watch`
git --version
gh auth status
```

Docker Desktop must be **running** (whale icon in the tray).

## Step 2: The repo

Already done for you: the repo exists with `README.md`, `LICENSE`, `.gitignore`, `.gitattributes`
and `CLAUDE.md`, and it's pushed to GitHub. Read two of them:

- `.gitignore`: `node_modules/` is never committed (`npm install` recreates it), and `.env` is
  never committed (**secrets stay out of git**). We commit `.env.example` with fake values instead.
- `.gitattributes`: `* text=auto eol=lf` forces Linux line endings. On Windows, git would otherwise
  check files out with CRLF, and a shell script or config file with CRLF breaks inside a Linux
  container with confusing errors like `/bin/sh^M: not found`.

## Step 3: Root `package.json`

Create `package.json` in the repo root:

```json
{
  "name": "time-tracker",
  "private": true,
  "workspaces": ["apps/*"],
  "engines": { "node": ">=24" }
}
```

| Line | Meaning |
|---|---|
| `"private": true` | Stops you from publishing this to the npm registry by accident. Workspaces *require* it. |
| `"workspaces": ["apps/*"]` | Every folder in `apps/` with a `package.json` is a workspace package. |
| `"engines"` | Documents that we need Node 24+. |

## Commit

```bash
git add package.json
git commit -m "chore: npm workspaces root"
git push
```

## Questions

1. Why is `.env` in `.gitignore` but `.env.example` isn't?
2. What's the difference between `package.json` and `package-lock.json`, and why is there only one lockfile for the whole repo?
3. You changed an API response shape. Why is it easier to keep the frontend in sync in a monorepo?
