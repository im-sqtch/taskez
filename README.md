# TaskEz

**A mobile-first task and project manager for small teams**, built as an installable PWA with React, TypeScript and Supabase.

**Live demo:** https://taskez-rho.vercel.app · The interface is in Brazilian Portuguese.

<!-- TODO: add 2–3 screenshots here (mobile list, kanban, desktop split view). -->

## Features

- **Workspaces, projects and tasks** with kanban, table and list views, drag-and-drop ordering, subtasks and multiple assignees
- **Recurring tasks** with projected occurrences on a calendar
- **Project chat** with mentions, reactions and unread badges, plus file attachments shared across projects
- **Push notifications**, including scheduled reminders (Web Push through a Supabase Edge Function)
- **Offline queue**: changes made without a connection sync when the app is back online
- **Focus mode** with Pomodoro timers, picture-in-picture and background music
- **Gamification**: a pixel-art companion, XP, achievements and an item shop
- Dark and light themes, desktop layout with sidebar and list/detail split view

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Zustand, React Router, dnd-kit, Framer Motion |
| Backend | Supabase: PostgreSQL, Auth, Storage, Realtime, row level security, Edge Functions (Deno) |
| Quality | Oxlint, strict TypeScript, Node test runner, Playwright browser tests |
| CI/CD | GitHub Actions on every pull request (lint, type check, build, unit and browser tests), deployed on Vercel |

## Architecture notes

- **Security in the database.** Access rules live in PostgreSQL row level security policies, not only in the UI. The schema is versioned in 55 migrations under `supabase/migrations`, including a fix that blocks privilege escalation between workspace members and columns locked against client-side edits.
- **Server-side jobs** run as Edge Functions: `send-push` (notifications), `purge-trash` (scheduled cleanup) and `delete-account`.
- **State** is split into small Zustand stores (`dataStore`, `contactsStore`, `pomodoroStore`, `gameStore`).
- **Tests** cover recurrence math, table calculations, read receipts and the game economy, plus browser tests for the main flows.

## Running locally

```bash
git clone https://github.com/im-sqtch/taskez.git
cd taskez
npm install
printf 'VITE_SUPABASE_URL=...\nVITE_SUPABASE_ANON_KEY=...\n' > .env   # your Supabase project keys
npm run dev
```

Apply the database schema to your Supabase project with `supabase db push`.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type check and build for production |
| `npm run lint` | Run Oxlint |
| `npm test` | Unit tests |
| `npm run test:browser` | Playwright browser tests |

## Author

**Gabriel Bomtempo**, Full Stack Developer (Laravel, PHP, React, Vue.js) · [LinkedIn](https://www.linkedin.com/in/gabriel-laraveldev/) · [GitHub](https://github.com/im-sqtch)
