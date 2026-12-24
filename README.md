# Commitlite

Plan your day with time estimates that learn from you, focus on one task at a time, and keep a streak going.

**Live app:** https://productivity-app-xi-beryl.vercel.app

## Features

- **Tasks with time estimates.** Type `Write essay 45m #school`, or leave the time out and get a suggestion. Suggestions come from how long similar tasks really took you, measured by the timer or filled in when you finish. Without a similar task you get a starting guess.
- **Day plan.** Shows how much work is left and when you'll finish, breaks included. It corrects for how far off your own estimates usually are, and offers to move tasks when the day is overbooked.
- **Focus timer.** Focus rounds with short and long breaks that start by themselves. Time is tracked per task and survives a reload.
- **Daily log.** Entries, plus cheats in three tiers. Finished tasks are logged for you, and you can look back at earlier days.
- **Trends.** Streaks, a commit graph, entries per day, clean days, focus time and how accurate your estimates are.
- **Account.** Sign up, sign in, password reset, settings and a download of all your data.

## Stack

React, TypeScript, Vite, Tailwind CSS, Firebase (Authentication and Realtime Database), hosted on Vercel.

## Running it locally

```bash
npm install
cp .env.example .env   # fill in from Firebase console > Project settings
npm run dev
```

To work without touching the real project, use the Firebase emulators (they need Java). Put this in `.env.local`:

```bash
VITE_FIREBASE_EMULATOR=true
VITE_FIREBASE_API_KEY=demo
VITE_FIREBASE_AUTH_DOMAIN=demo-commitlite.firebaseapp.com
VITE_FIREBASE_DB_URL=http://127.0.0.1:9000/?ns=demo-commitlite-default-rtdb
VITE_FIREBASE_PROJECT_ID=demo-commitlite
VITE_FIREBASE_APP_ID=demo
```

Then start them alongside `npm run dev`:

```bash
npx firebase-tools emulators:start --project demo-commitlite
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit and component tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run build` | Typecheck and production build |

## How it fits together

```
src/
  utils/        logic with no React or Firebase: dates, logs, stats, estimates, plan, timer
  data/         reads (one live subscription) and writes (actions.ts)
  hooks/        shared React hooks
  components/   the interface
  types.ts      data types, matching the database
```

Everything is stored under `users/<uid>/`:

| Path | Contents |
| --- | --- |
| `entries`, `cheats` | Logs, each with a timestamp |
| `tasks` | Tasks with estimate, tag and completion time |
| `sessions` | Focus time, linked to a task |
| `settings` | Daily goal, timer lengths, end of day |
| `lastSignIn` | Last day the check-in was dismissed |
| `history` | Logs archived by older versions; read, never written |

A log belongs to the local day of its timestamp. "Today" is worked out from that, so nothing is moved or deleted at midnight.

`database.rules.json` lets people reach only their own data. Vercel does not deploy it; change the live rules with `npx firebase-tools deploy --only database --project <project-id>`.
