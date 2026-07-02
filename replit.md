# OST Website

A full-stack cinematic music library for a novel's original soundtrack. Features a dark glassmorphism UI, full track library with search/filter/sort, a floating audio player with shuffle/repeat, and a password-protected admin dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/ost-website run dev` — run the frontend (port 23408)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `SESSION_SECRET` — express-session secret
- Required env: `ADMIN_PASSWORD` — defaults to `creatrix.` if not set

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Wouter routing, Framer Motion, Tailwind CSS v4
- API: Express 5 + express-session
- DB: PostgreSQL + Drizzle ORM
- Auth: Session-based admin auth (bcrypt password check)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle for API), Vite (frontend)
- Object storage: GCS via Replit object storage SDK

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI source of truth for all endpoints
- `lib/db/src/schema/` — Drizzle ORM table schemas (`tracks.ts`, `siteSettings.ts`)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/middlewares/auth.ts` — `requireAdmin` middleware
- `artifacts/api-server/src/types/session.d.ts` — session type augmentation
- `artifacts/ost-website/src/lib/audio-context.tsx` — global audio player state
- `artifacts/ost-website/src/lib/theme-provider.tsx` — dark/light theme context
- `artifacts/ost-website/src/pages/` — home, track-detail, admin/login, admin/dashboard
- `artifacts/ost-website/src/components/` — audio-player, track-card, animated-background

## Architecture decisions

- Contract-first API: all endpoints defined in OpenAPI, Orval generates React Query hooks + Zod schemas. Server uses generated Zod for validation.
- Session-based admin auth (not JWT): simpler for single-admin use case; `express-session` with `SESSION_SECRET` env var.
- File uploads: frontend requests a presigned GCS upload URL from `/api/storage/upload-url`, then PUTs directly to GCS. The returned `objectPath` is stored in the DB and served back via `/api/storage/:path*`.
- `types/session.d.ts` is included via tsconfig `include` — **do not** import it as a side-effect module in source files (esbuild can't bundle `.d.ts` files).
- Drag-and-drop reorder uses HTML5 DnD API (no extra packages); calls `/api/tracks/reorder`.

## Product

- **Library homepage**: hero with site title/stats, Featured section, Recently Added section, full searchable/filterable/sortable track grid with genre pills.
- **Track detail page**: large cover art, metadata, genres, description, play button.
- **Floating audio player**: seek bar, shuffle, prev/next, play/pause, repeat cycle, volume, Picture-in-Picture mini player.
- **Admin dashboard** (password: `creatrix.`): full CRUD for tracks, drag-and-drop reorder, file upload (cover art + audio), site settings management.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Do NOT `import "../types/session"` in runtime `.ts` files — esbuild can't bundle `.d.ts`. It's picked up automatically via tsconfig `include`.
- Always run `pnpm run typecheck:libs` after changes to `lib/*` packages before checking leaf packages.
- Google Fonts `@import url(...)` must be the **absolute first line** in `index.css` (before any `@import "tailwindcss"`).
- The admin password defaults to `creatrix.` — set `ADMIN_PASSWORD` env var in production.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
