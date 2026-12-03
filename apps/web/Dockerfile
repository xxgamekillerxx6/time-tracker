# syntax=docker/dockerfile:1
# Build context is the REPO ROOT (npm workspaces need the root lockfile).

# ---------- deps ----------
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w @tt/web

# ---------- dev: Vite dev server with HMR ----------
FROM deps AS dev
COPY packages/shared packages/shared
COPY apps/web apps/web
WORKDIR /app/apps/web
EXPOSE 5173
CMD ["npx", "vite"]

# ---------- build: static files ----------
FROM deps AS build
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN npm run build -w @tt/web

# ---------- prod: Caddy serves the SPA and proxies /api ----------
FROM caddy:2.11-alpine AS prod
COPY infra/caddy/Caddyfile.prod /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
