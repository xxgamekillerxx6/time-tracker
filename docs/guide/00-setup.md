# 00 · Tools and repo setup

## Why

Before writing any feature, you need three things: the right tools, a repo that's already on
GitHub (so every step is saved and visible), and a folder layout that fits both a backend and
a frontend.

## Concepts

- **Monorepo.** The API and the web app live in one git repo. One clone, one PR can touch both,
  and one CI pipeline covers both.
- **npm workspaces.** npm's built-in monorepo support. Every folder under `apps/` is its own
  package with its own `package.json`, but `npm install` runs once at the root and all of
  them share one `node_modules`.

## Step 1: Check your tools

```bash
node -v      # v24.x  (Node 24 can run TypeScript files directly)
npm -v
docker --version
docker compose version
git --version
gh auth status
```

**What this does:** confirms each tool exists and checks its version. Node **24** matters:
lesson 02 relies on Node running `.ts` files without a build step ("type stripping").

## Step 2: The repo

Already done for you: the repo is initialized, has a `README.md`, `LICENSE`, `.gitignore`
and `CLAUDE.md`, and is pushed to GitHub. Open `.gitignore` and read it:

- `node_modules/`: never commit dependencies, `npm install` recreates them.
- `.env`: **secrets never go into git.** We commit `.env.example` (fake values) instead.
- `.claude/settings.local.json`: your per-machine Claude settings.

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

**What each line does:**

| Line | Meaning |
|---|---|
| `"private": true` | Stops you from publishing this to the npm registry by accident. Workspaces *require* it. |
| `"workspaces": ["apps/*"]` | Every folder in `apps/` with a `package.json` is a workspace package. |
| `"engines"` | Documents that we need Node 24+. |

Then create the folders:

```bash
mkdir -p apps/api apps/web
```

## Check it works

```bash
npm install          # creates package-lock.json, nothing to install yet
git status           # package.json + package-lock.json are new
```

## Commit

```bash
git add package.json package-lock.json
git commit -m "chore: npm workspaces root"
git push
```

`package-lock.json` *is* committed. It pins the exact versions of every dependency, so CI and
your coworkers get the same install as you.

## Questions

1. Why is `.env` in `.gitignore` but `.env.example` isn't?
2. What's the difference between `package.json` and `package-lock.json`?
3. What would go wrong if the API and web app were in two separate repos and you changed an API
   response shape?
