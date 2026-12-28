# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Scraplet is a three-package repo (no root `package.json` or workspace tooling, so run commands from inside each package):

- `backend/` is a NestJS 12 API with Prisma 7 (Postgres via `@prisma/adapter-pg`), Redis, and CQRS.
- `web/` is the React PWA people use (Vite, TanStack Router/Query, Tailwind 4, Base UI, Dexie), at scraplet.app.
- `mobile/` is an Expo SDK 58 / React Native app using Expo Router. No longer shipped; `web/` was ported from it.

The product idea, as the Prisma schema shows: during the day a user captures **Snippets** (text, voice, or share-sheet, synced from the device). Each calendar day is a **DailySession** that moves through `open → interviewing → drafted → finalized`. The AI asks follow-up **Questions**, writes an **Entry** draft (`aiDraft`), and the user edits it into the final `body`. A **StyleProfile** (sample entries plus notes) steers the AI's writing voice. Most feature controllers are still stubs that only have route comments (e.g. `days.controller.ts`: `GET /days/:date`, `GET /days/:date/interview`, `POST /days/:date/draft`, `POST /days/:date/finalize`).

## Backend commands (`cd backend`)

```bash
npm run dev            # nest start --watch
npm run build          # nest build -> dist/
npm run typecheck      # tsc --noEmit
npm run lint           # eslint --fix
npm run format         # prettier
npm test               # jest (with --experimental-vm-modules, needed because NestJS 12 is ESM-only), rootDir=src
npm test -- path/to/file.spec.ts    # single test file (bare `npx jest` fails on ESM imports)
npm test -- -t "test name"          # single test by name
npm run db:generate    # prisma generate -> src/generated/prisma
npm run db:migrate     # prisma migrate dev
```

The `test/` directory does not exist yet, so `test:e2e` won't run until it is created.

The Prisma CLI config is `backend/prisma7.config.ts`. It reads `DATABASE_URL` from `.env`, and `schema.prisma` has no `url` in its datasource. Copy `.env.example` to `.env` before starting the app.

## Backend architecture

- **Bootstrap (`src/main.ts`, `src/config/index.ts`).** Sets the global prefix `/api`. Also sets up CORS (extra origins and headers come from the JSON-array env vars `CORS_ORIGIN`, `CORS_ALLOWED_HEADERS`, `CORS_EXPOSED_HEADERS`), a strict global `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`, so every accepted DTO field needs a class-validator decorator), and global Prisma exception filters. Swagger is served at `/api/swagger` only when `NODE_ENV=development`.
- **Config (`src/services/configService/`).** A custom `ConfigService` validates `process.env` against a Zod schema (`config.schema.ts`) at startup and exposes typed `get(key)`, which throws if the value is missing. When you add an env var, add it to the schema and to `.env.example`. `PrismaService` reads `DATABASE_URL` straight from `process.env`.
- **Global services (`src/services/globalservices.module.ts`).** A `@Global()` module that provides `AppLogger`, `ConfigService`, `EmailService` (Resend HTTP API), `PrismaService`, and `RedisService` (`ioredis`). Inject these anywhere without importing a module.
- **Features (`src/features/<name>/`).** Each feature has a `<name>.module.ts` and a `<name>.controller.ts`, and the module is registered in `app.module.ts`. Controllers inject `CommandBus`/`QueryBus` from `@nestjs/cqrs`. Business logic is meant to live in command/query handlers registered as module providers, not in services called directly from controllers.
- **Auth.** Opaque bearer tokens stored in Redis. `AuthGuard` (`src/guards/auth.guard.ts`) is global and skips anything marked `@Public()`. Sign-up needs a one-time invite link (`shared/signup-gate.ts`) except for the first account; `ADMIN_EMAILS` can make links in Settings, and `REGISTRATION_OPEN=true` lets anyone in.
- **Quote and weather.** The first draft of an entry also stores a quote or Bible verse (`Entry.inspiration`) and a weather snapshot (`Entry.weather`), picked by `days/shared/entry-extras.service.ts` from the user's settings. They never reach the AI, a failed lookup never blocks the draft, and redrafting keeps them. Sources: ZenQuotes, `services/bible-verses.ts`, Open-Meteo (no keys).
- **Memory.** An hourly job (`features/memories/memory.service.ts`) has the small model (`ANTHROPIC_SMALL_MODEL`, Haiku) read each day once it's over and keep a few facts in `Memory`; a changed day is read again (`DailySession.memorizedAt`), and a monthly pass merges duplicates. Only the interview prompt gets them, never the draft. Removing one marks it `forgotten` so it isn't saved again; clearing deletes them all. `User.memoryEnabled` turns it off. `dist/backfill-memories.js <email> [--run]` reads days from before the feature.
- **Photos.** JPEGs in a private Cloudflare R2 bucket (`services/photo-storage.service.ts`, `features/photos/`), one `Photo` row each, served only through the API. The four `R2_*` settings are optional: without them `GET /photos` answers `enabled: false` and devices keep their photos until it's true. Photos never go to the AI.
- **Prisma.** The client is generated into `src/generated/prisma` (gitignored) and imported as `@prisma/generated` (tsconfig path). `@src/*` also maps to `src/*`. Re-run `npm run db:generate` after every schema change. Every model has a `userId` relation to `User`, and tables use snake_case names through `@@map`.

## Web (`cd web`)

```bash
npm run dev         # http://localhost:5173, proxies /api to localhost:3000 (API_PROXY to change)
npm run typecheck   # generates the route tree, then tsc
npm test            # vitest (IndexedDB is faked)
npm run build       # dist/, including the service worker
```

- **Routes** are files in `src/routes/` (`_app` = signed in, `_auth` = signed out, `_tabs` = with the tab bar). Pages read data through `src/lib/`.
- **Offline first.** Snippets are written to IndexedDB (`src/lib/db.ts`) and pushed by the sync engine (`src/lib/sync/`); days and entries are a read-through cache. API responses are never cached by the service worker. Device settings and the bearer token are in localStorage.
- **Photos** (`src/lib/photos/`) are resized to JPEG on the device, saved to IndexedDB and uploaded by their own sync, so they never hold up snippets. Files of uploaded photos are a cache; pending ones are the only copy.
- **Updates.** `PwaStatus` offers "A new version is ready" and never reloads by itself. `vite dev` has no service worker, so test PWA behaviour with a build.
- **Colors** are CSS variables in `src/styles.css`, exposed as Tailwind names (`bg-surface`, `text-ink-2`, `bg-accent`).
- **Icons**: replace `scripts/icon-source.png` (512x512), then `npm run generate-pwa-assets`.

## Deployment

The root `Dockerfile` builds one image: the API also serves `web/` (`WEB_DIST`, `backend/src/web-static.ts`, which sets the cache headers updates depend on). `deploy/` has the compose file (app, Postgres, Redis) and `.env.example`. The server is x86:

```bash
docker build --platform linux/amd64 -t journalai:amd64 .
docker save journalai:amd64 | gzip | ssh docker-external 'gunzip | docker load'
ssh docker-external 'cd /docker/docker-compose/journalai && docker compose up -d'
```

Backups: `deploy/backup/` has the scripts cron runs on the server (installed in `~/scripts`): a nightly database dump, kept there and on the Unraid share, and a morning check that alerts the admins' phones through `dist/alert-admins.js`. Photos in R2 aren't included.

## Mobile (`cd mobile`)

Read `mobile/AGENTS.md` before touching Expo code. The main points:

- Expo APIs change every SDK. Check the `expo` major version in `package.json` (currently 58) and consult `https://docs.expo.dev/versions/v58.0.0/` or `https://docs.expo.dev/llms.txt` rather than relying on memory.
- Add dependencies with `npx expo install <pkg>`, not `npm install`.
- Before calling a task done, run `npx expo lint` and `npx tsc --noEmit`. Start the app with `npx expo start`.
- `npm test` runs Jest (`jest-expo` preset, `*.test.ts` files). Local data is expo-sqlite + Drizzle: schema in `src/lib/db/schema.ts`; after changing it run `npm run db:generate` to write a migration into `src/lib/db/migrations/` (applied on launch in the root layout).
- Routes live in `src/app/` and use Expo Router file-based routing (every file is a screen, and `_layout.tsx` files define navigators). Non-route code goes in `src/components`, `src/hooks`, and `src/constants`, imported through the `@/` alias. Platform variants use a `.web.tsx` suffix.
- `ios/` and `android/` are generated by Continuous Native Generation. Never edit them by hand; configure native behavior in `app.json` and config plugins instead.
- Typed routes and the React Compiler are enabled in `app.json`.

Design tokens (colors, `Typography`, `Spacing`, `Radius`) live in `src/constants/theme.ts`; Inter and Newsreader load at startup via `src/hooks/use-app-fonts.ts`. Shared primitives (`Screen`, `Card`, `Button`, `IconButton`, `TextField`, `Chip`, `EmptyState`, `Icon`) are in `src/components/ui/`. Routes: `(tabs)` (Today / Days / Settings) and an `(auth)` stub. EAS profiles are in `eas.json`. The app talks to the backend through `src/lib/api/client.ts` (base URL from `EXPO_PUBLIC_API_URL`).
