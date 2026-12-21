# HYS Africa Youth Talent & Innovation Challenge Platform

A mobile-first talent league for young people (18–35) in the Kenya pilot. Participants solve practical challenges, receive rubric-based scores and feedback, advance through stages, and build verified portfolios.

The build plan is in `../PLAN.md` (Phases 0–8).

## Stack

- Next.js 16 (App Router, Cache Components, `useOffline`), TypeScript, Tailwind CSS 4
- Supabase (Postgres, Auth, Storage): project `hys-africa` (ref `xipoelekysqmokylxkxn`) in the PONTAFRIC organisation, hosted in Frankfurt (`eu-central-1`)
- Vercel, with functions pinned to `fra1` in `vercel.json`
- Installable PWA, with an offline fallback page (`public/sw.js`, `public/offline.html`)

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm run dev
```

The site runs without Supabase settings. In that case the auth session code is skipped.

## Layout

- `src/config/brand.ts`: names, tracks, stages and rubric (one place to edit copy)
- `src/app/globals.css`: brand colour tokens. They are placeholders until the official HYS Africa colours are supplied.
- `src/app/(public)`: public website
- `src/app/(app)`: participant app shell. In Phase 0 it is an open preview; Phase 1 puts it behind sign-in.
- `src/lib/supabase`: Supabase clients (browser, server, proxy session refresh)
- `src/app/api/health`: health check that confirms the app can reach Supabase
- `scripts/make-icons.mjs`: regenerates the PWA icons. Run it again after the logo changes.
