# 02 · API skeleton: Fastify, a health route, the first test

## Why

Start with the smallest API that runs, is type-checked, and has **one passing test**. Every
feature after this adds to a base you already trust.

## Concepts

- **Fastify.** A Node web framework. You register *routes* (method + URL + handler) and it
  handles HTTP, JSON parsing and logging.
- **Type stripping.** Node 24 runs `.ts` files directly by *erasing* the type annotations.
  It does **not** type-check them. That's what `tsc --noEmit` is for (and later CI).
- **`app` vs `server` split.** `app.ts` *builds* the app and `server.ts` *starts* it on a port.
  Tests import `app.ts` and never open a real port.

## Step 1: The package

Create `apps/api/package.json`:

```json
{
  "name": "@tt/api",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "node --env-file=../../.env --watch src/server.ts",
    "start": "node src/server.ts",
    "test": "node --test \"src/**/*.test.ts\"",
    "typecheck": "tsc --noEmit"
  }
}
```

| Line | Meaning |
|---|---|
| `"name": "@tt/api"` | The workspace name. From the root: `npm run dev -w @tt/api`. |
| `"type": "module"` | Use modern `import`/`export` (ES modules), not `require`. |
| `--env-file=../../.env` | Node loads the root `.env` into `process.env`. Built in, no `dotenv` needed. |
| `--watch` | Restarts the server when you save a file. |
| `node --test "src/**/*.test.ts"` | Node's built-in test runner. Finds and runs every `*.test.ts`. |
| `tsc --noEmit` | Type-check only. Don't produce `.js` files (Node runs the `.ts` itself). |

Install dependencies **from the repo root**:

```bash
npm install fastify -w @tt/api
npm install -D typescript @types/node@24 -w @tt/api
```

`-w @tt/api` means "add this to the api workspace". `-D` means dev dependency (only needed while
developing, not in production). `@types/node@24` matches our Node version.

## Step 2: `tsconfig.json`

Create `apps/api/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "es2024",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "strict": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["src", "drizzle.config.ts"]
}
```

The important ones:

- `strict`: all the strict checks on. `null` and `undefined` must be handled explicitly.
- `module/moduleResolution: nodenext`: resolve imports exactly like Node does.
- `allowImportingTsExtensions`: lets us write `import ... from './app.ts'`. Node needs the real
  extension because it doesn't rewrite paths.
- `erasableSyntaxOnly`: errors on TS features that *generate* code (`enum`, `namespace`,
  constructor parameter properties). Node can only erase types, so those would crash at runtime.
- `verbatimModuleSyntax`: type-only imports must be written `import type { X }`, so Node knows to
  drop them.

## Step 3: The app

Create `apps/api/src/app.ts`:

```ts
import Fastify from 'fastify';

export function buildApp({ logger = true } = {}) {
  const app = Fastify({ logger });

  app.get('/health', async () => {
    return { status: 'ok' };
  });

  return app;
}
```

- `buildApp` is a *factory function*: each call returns a fresh app. Tests get an isolated
  app each time.
- `{ logger = true } = {}` destructures an options object with a default. Tests pass
  `{ logger: false }` to keep the output clean.
- `app.get('/health', handler)` registers a route for `GET /health`. Whatever the async handler
  returns, Fastify serialises it as JSON with status 200.
- A health route is what Docker and load balancers ping to ask "are you alive?" (lesson 14).

Create `apps/api/src/server.ts`:

```ts
import { buildApp } from './app.ts';

const app = buildApp();
const port = Number(process.env.PORT ?? 3000);

await app.listen({ port, host: '0.0.0.0' });
```

- `process.env.PORT ?? 3000`: `??` ("nullish coalescing") uses 3000 only if `PORT` is
  `undefined`/`null`. Env vars are always strings, hence `Number(...)`.
- `host: '0.0.0.0'` listens on all network interfaces. With the default (`localhost`), the
  API would be unreachable from outside its Docker container later.
- Top-level `await` works because we're an ES module.

## Step 4: The first test

Create `apps/api/src/app.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from './app.ts';

test('GET /health answers ok', async () => {
  const app = buildApp({ logger: false });

  const res = await app.inject({ method: 'GET', url: '/health' });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { status: 'ok' });
});
```

- `app.inject(...)` fakes an HTTP request *in memory*. No port, no network, fast.
- The test follows **arrange / act / assert**, separated by blank lines.
- `deepEqual` compares object contents. `equal` would compare object identity and fail.

## Check it works

```bash
npm test -w @tt/api              # ℹ pass 1
npm run typecheck -w @tt/api     # no output = no errors
npm run dev -w @tt/api
```

In a second terminal:

```bash
curl http://localhost:3000/health     # {"status":"ok"}
```

Watch the dev terminal: Fastify logs every request as JSON.

**Break it on purpose:** change `'ok'` to `'okay'` in `app.ts`, then run the test and read the
failure message. Change it back.

## Commit

```bash
git add apps/api package-lock.json
git commit -m "feat(api): fastify skeleton with health route and test"
git push
```

## Questions

1. Node runs your `.ts` file. Does that mean a type error stops the server from starting? (Try it.)
2. Why does the test never call `app.listen()`?
3. What would happen inside Docker if `host` stayed as `localhost`?
