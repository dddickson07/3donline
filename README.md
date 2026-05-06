# 3DOnline

A multi-user web app for designing real spaces in 3D. Scan a room with the iPhone/iPad companion app, then drop virtual furniture into the scan from a desktop browser.

```
 ┌────────────────────┐         ┌──────────────────────┐
 │  iOS scanner app   │ upload  │  Next.js web app     │
 │  (RoomPlan + LiDAR)│ ──────▶ │  - auth (Google/Apple)│
 │  Sign in with Apple│         │  - scan gallery       │
 └────────────────────┘         │  - 3D editor          │
                                │  - design versions    │
                                │  - shareable links    │
                                └──────────────────────┘
                                          │
                                          ▼
                              ┌──────────────────────┐
                              │ Vercel Postgres      │
                              │ Vercel Blob (USDZ)   │
                              └──────────────────────┘
```

## Status

Phase 1 of the build (auth + database + per-user storage). Earlier the repo only had viewer demos; see `node_modules/next/dist/docs/` (Next.js 16) before changing framework code — the conventions differ from older Next.js.

What works today:
- Gaussian Splat viewer (`components/SplatViewer.tsx`) and USDZ/GLB viewer (`components/USDZViewer.tsx`) with WASD + mouse-look navigation.
- Demo splats (`/api/demo/[scene]`) that proxy public HuggingFace splats.
- Anonymous scan upload to Vercel Blob (being replaced with per-user storage in Phase 1).

Roadmap:
1. **Phase 1 (in progress) — auth, database, per-user storage.**
2. Phase 2 — iOS RoomPlan companion app.
3. Phase 3 — drag-from-library editor (`/design/[id]`) with `TransformControls` gizmo.
4. Phase 4 — design versioning + shareable read-only links.
5. Phase 5 — floor snapping + wall-collision-aware placement using RoomPlan's tagged geometry.
6. Phase 6 — curated CC0 GLB library + scan thumbnails.

## Getting started locally

Prerequisites you must set up yourself (see `SETUP.md`):

- A Vercel Postgres database (provides `POSTGRES_URL`).
- A Vercel Blob store (provides `BLOB_READ_WRITE_TOKEN`).
- A Google OAuth 2.0 client (free).
- *Optional for now:* Apple Sign In credentials (requires Apple Developer account, $99/yr).

Then:

```bash
cp .env.example .env.local       # fill in the values
npm install
npm run db:migrate               # apply Drizzle migrations
npm run dev                      # http://localhost:3000
```

## Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Three.js + `@mkkellogg/gaussian-splats-3d`
- Auth.js v5 (NextAuth) — Google + Apple providers
- Drizzle ORM + Vercel Postgres
- Vercel Blob (file storage)
- Tailwind CSS 4

## Repo layout

```
app/
  api/
    auth/[...nextauth]/route.ts   # NextAuth handler
    upload/route.ts                # Per-user blob upload (Phase 1)
    scenes/route.ts                # List/delete scans (per-user, Phase 1)
    demo/[scene]/route.ts          # Public demo splat proxy
  layout.tsx
  page.tsx                         # Landing + gallery
auth.ts                            # NextAuth config (Phase 1)
db/
  schema.ts                        # Drizzle tables
  index.ts                         # DB client
  migrations/                      # Generated SQL
components/
  SplatViewer.tsx
  USDZViewer.tsx
  SceneGallery.tsx
public/
  library/                         # CC0 GLB models (Phase 6)
ios/                               # Swift companion app (Phase 2)
proxy.ts                           # Auth proxy (Next.js 16 replaces middleware)
SETUP.md                           # External-account setup checklist
```

## Notes for contributors

- **Read `node_modules/next/dist/docs/` before writing Next-specific code.** Next.js 16 renamed `middleware.ts` → `proxy.ts`, made `cookies()` and `headers()` async, and stabilized several APIs.
- Path alias `@/*` resolves to the repo root — use `import { auth } from '@/auth'` etc.
