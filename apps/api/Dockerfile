# syntax=docker/dockerfile:1
# Build context is the REPO ROOT (npm workspaces need the root lockfile).

# ---------- base ----------
FROM node:24-alpine AS base
WORKDIR /app

# ---------- dev: all deps, source synced in by `docker compose watch` ----------
FROM base AS dev
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w @tt/api
COPY packages/shared packages/shared
COPY apps/api apps/api
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "--watch", "src/server.ts"]

# ---------- prod-deps: runtime deps only ----------
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w @tt/api --omit=dev

# ---------- prod: slim, non-root ----------
FROM base AS prod
ENV NODE_ENV=production TZ=UTC
COPY --from=prod-deps /app /app
COPY packages/shared/src packages/shared/src
COPY apps/api/src apps/api/src
COPY apps/api/drizzle apps/api/drizzle
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/ready || exit 1
CMD ["node", "src/server.ts"]
