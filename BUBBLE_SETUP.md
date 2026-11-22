# Bubble — run it

## 1. Install
```sh
git clone https://github.com/cs147L-26au/Bubble.git
cd Bubble
npm ci          # or: npm install
```

## 2. (Optional) Turn on the cloud backend
The app works with no setup: data saves on the phone. To sync accounts and data with Supabase:

1. Create a free project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → **Run**, then `supabase/health_and_duck.sql` → **Run**.
   For the physical duck, also deploy the Edge Function: `supabase functions deploy duck-signal --no-verify-jwt`.
3. Authentication → Sign In / Providers → Email → turn **off** "Confirm email" (so test accounts work instantly).
4. `cp .env.example .env` and paste the project URL and anon key (Project Settings → API).
5. Restart `npm start` so Expo picks up `.env`.

`.env` is not committed; it is uploaded with our Canvas submission.

## 3. Run
```sh
npm start            # Expo Go
npm run start:dev    # our development build
```
Scan the QR code with the iPhone camera (same Wi-Fi as the laptop).

## How the backend works
- `src/data/BubbleStore.tsx` — the store. Screens call `useBubble()` → `{ state, health, actions }`.
- Offline-first: every change is saved on the phone first (AsyncStorage), marked as unsynced, then pushed to
  Supabase in the background (`src/data/cloud.ts`). Failures are kept and retried every minute and when the app
  opens; Settings shows the sync status and a "Sync now" button.
- Accounts: Supabase Auth email + password (sign up, log in, reset password, log out).
- Tables (`supabase/schema.sql`): `profiles`, `settings`, `ducks`, `sessions`, all with row-level security.
- Health history (`supabase/health_and_duck.sql`): `health_days` keeps one row per user per day (score, focus, rest,
  streak, sleep, breaks, blocked-app opens). The app saves today's and yesterday's rows; screens read real data.
- Duck health (`src/data/duckHealth.ts`): focus quality weighted to the last ~2 days (70%), rest (30%: last night's
  sleep, screen breaks, phone after midnight, from the duck), streak bonus, minus 3 per blocked-app open today.

## The physical duck
```
duck (ESP32) ──Wi-Fi──► Edge Function duck-signal ──► duck_signals ──realtime──► app
                       (checks the duck's secret)     duck_devices (battery, last seen)
```
- Each duck has a row in `duck_devices` (id + sha256 of its secret). Our first duck: **duck-001**.
- The duck POSTs `{device_id, secret, battery, signals:[{type, age_s, id}]}` to `/functions/v1/duck-signal`.
  Types: `phone_docked`, `phone_undocked`, `button`, `squeeze`, `heartbeat`. It replies with the duck's mood for the LED.
- In the app: Settings → Duck & device → **Link your duck over Wi-Fi** (ID + code from the sticker).
- What the app does with signals: phone on the duck at night = sleep, during the day = a screen break (Rest score);
  the button starts a 50-min focus session or ends the current one.
- Firmware: `hardware/duck_client/duck_client.ino` (copy `secrets.example.h` to `secrets.h`).
- No hardware yet? `node scripts/duck-sim.mjs night` / `break` / `button` / `dock` / `undock` (needs `DUCK_ID` and
  `DUCK_SECRET` in `.env`).
- Demo account: Settings → **Add demo history** seeds 3 weeks of sessions and duck sleep into the signed-in account.
- Coins: 1 coin per 10 focused minutes when a session ends; spent in My duck.
- External API: `src/data/quotes.ts` fetches a daily line from ZenQuotes (cached per day, built-in fallback offline).

## Wizard of Oz (not real in the prototype)
Bluetooth duck pairing in onboarding (always succeeds; the real link is Wi-Fi, above), app blocking, calendar access.
Blocked-app opens are recorded with `actions.recordBlockedAppOpen(appId)`; iOS doesn't let the prototype detect them,
so they come from the blocking layer we fake. Without Supabase keys the phone-only build shows 3 sample weeks.
