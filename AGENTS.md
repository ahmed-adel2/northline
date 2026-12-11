# Agent Guide

## Project

Northline/DentoRash is a Next.js 16 + React 19 dental-clinic web application. It has a public clinic website and a Clerk-protected staff system backed by Supabase PostgreSQL and Drizzle ORM.

Read these before making changes:

- `PRODUCT.md` for product truth, capabilities, and boundaries.
- `DESIGN.md` for visual tokens and UI conventions.
- `README.md` for setup and commands.
- `package.json` for exact scripts and dependencies.

## Non-Negotiable Stack Rules

- Next.js App Router under `src/app`.
- TypeScript everywhere; no `any`.
- Tailwind CSS v4 is installed, but most existing UI styling is in project CSS. Reuse existing classes/tokens.
- Drizzle ORM for database access.
- Clerk for auth.
- Server Components and server actions for protected DB work.
- Add `"use client"` only for interactive browser-owned components.
- Do not add dependencies. If a missing dependency is genuinely necessary, stop and request approval before changing the manifest.

## Repository Layout

- `src/app/(public)/`: public routes and public layouts.
- `src/app/(app)/`: staff routes, server actions, client modules, and internal CSS.
- `src/app/api/`: API route handlers.
- `src/app/checkin/`: Clerk patient-arrival/check-in flow.
- `src/app/sign-in/` and `src/app/sign-up/`: Clerk UI routes.
- `src/components/public/`: public reusable components.
- `src/components/internal/`: staff reusable components.
- `src/lib/auth.ts`: Clerk/Drizzle staff-session and permission resolution.
- `src/lib/audit.ts`: audit logging helper.
- `src/lib/demo-data.ts`: synthetic demo data.
- `src/lib/public-clinic-settings.ts`: public settings fallback and database read.
- `src/lib/analytics.ts`: practice analytics calculations.
- `src/db/index.ts`: server-only Drizzle connection.
- `src/db/schema.ts`: tables, enums, RLS, and inferred types.
- `scripts/seed.ts`: demo data seed.
- `scripts/wipe-demo.ts`: remove demo-flagged data.
- `drizzle/`: migration SQL and Drizzle metadata.
- `public/images/` and `public/videos/`: clinic media.

Route folders using `(public)` and `(app)` are route groups, not URL segments.

## Next.js Specifics

This is Next.js 16.4.6, not an older Next.js model. Before changing framework behavior, routes, params, search params, caching, middleware, or layouts, read the relevant local guide in `node_modules/next/dist/docs/`. The project also contains generated agent guidance:

```md
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
