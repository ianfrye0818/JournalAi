# syntax=docker/dockerfile:1.7
#
# One image for JournalAI: the NestJS API also serves the built web app (PWA) from the same
# origin. Migrations run on start, then the server listens on $PORT (3000).
#
#   docker build --platform linux/amd64 -t journalai:amd64 .
#
# See deploy/ for running it on a server.

FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# The web build is plain files, so it runs on the build machine's own architecture.
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM base AS backend
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --include=dev
COPY backend/ ./
# Generation needs a config URL, not access to the production database.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    npx prisma generate --config prisma7.config.ts \
 && npm run build

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 WEB_DIST=/app/public
# Dev dependencies stay in the image because the Prisma CLI runs migrations at startup.
COPY --from=backend --chown=node:node /app/package.json ./
COPY --from=backend --chown=node:node /app/node_modules ./node_modules
COPY --from=backend --chown=node:node /app/dist ./dist
COPY --from=backend --chown=node:node /app/prisma ./prisma
COPY --from=backend --chown=node:node /app/prisma7.config.ts ./
COPY --from=web --chown=node:node /web/dist ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy --config prisma7.config.ts && exec node dist/main.js"]
