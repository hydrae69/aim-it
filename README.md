# FitBharat

India's most affordable AI fitness coach — Hindi-English warmth, ₹10/day pricing, mobile-first dark UI.

## Features

- **Onboarding** — name, age, weight, height, goal (lose/gain/fit)
- **Subscription** — Razorpay-powered ₹10/day or ₹300/month plans (falls back to demo mode without keys)
- **Dashboard** — today's workout, calorie ring, steps card, water tracker, BMI + workouts done
- **Workouts** — 5 plans (Push / Pull / Legs / Core / Full Body), exercise lists, live logging with rest timer
- **Diet** — AI food search (Anthropic Claude) with calorie/macro lookup; meal breakdown by Breakfast / Lunch / Dinner / Snacks
- **AI Coach** — Hindi-English chat coach grounded in your profile + today's diet
- **Progress** — Recharts weight chart, 14-day workout heatmap, weekly steps + workouts
- **Steps tracker** — real accelerometer step counter (DeviceMotionEvent + peak detection), manual entry, and a Connect-Device screen explaining the native-app requirement for Google Fit / Apple Health
- **Profile** — edit stats, see streak + total workouts, subscription info

## Stack

- React 18 + Vite + TypeScript
- Express (serves API + static client)
- SQLite (`better-sqlite3`) + Drizzle ORM — `data.db` at project root
- TanStack Query v5
- Recharts (weight chart)
- Razorpay Checkout (via CDN script)
- Anthropic `claude-sonnet-4-20250514` (proxied through `/api/ai/*` — key never exposed to client)

## Environment

Copy `.env.example` to `.env` and fill in:

```
ANTHROPIC_API_KEY=sk-ant-...   # optional — without it, AI screens show a friendly fallback
RAZORPAY_KEY_ID=rzp_test_...   # optional — without it, Subscription runs DEMO MODE
RAZORPAY_KEY_SECRET=...
```

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints. Backend + frontend share the same port.

## Build + start production

```bash
npm run build
NODE_ENV=production node dist/index.cjs
```

Server listens on port 5000 by default.

## Data model

Single-user app (no auth) — `userId = "default"`. Tables in `shared/schema.ts`:

- `profile`, `subscription`
- `weight_entries`, `step_entries` (date PK), `workout_log`
- `diet_entries`, `water_entries` (date PK)
- `body_measurements`

## Notes

- **Native-only features** (real-time step sync with Health Connect / Apple Health, push notifications) need a Capacitor / React Native wrapper. The web app surfaces them as "Notify me when available" so users understand the limitation.
- **DeviceMotion permission** on iOS is requested on user tap from the Steps screen.
- The Anthropic key is read **only on the server** and never sent to the browser.
