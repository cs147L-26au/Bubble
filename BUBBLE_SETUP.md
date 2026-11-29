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

## Phone data and permissions (`src/data/device.ts`)
After pulling, run `npm install` once (adds `expo-calendar`, `expo-contacts`, `expo-notifications`; all work in Expo Go).
Each screen shows Bubble's own "Allow …?" dialog first, then the real iOS permission sheet.
- **Contacts** (onboarding "Who can always reach you?", Settings · Allow notifications from): the real address book,
  names only. Names stay on the phone; Supabase only keeps the chosen ids.
- **Calendar** (onboarding step 2, Settings · Change blocking times → calendar): the phone's calendars (Apple Calendar
  includes iCloud/Google/Outlook accounts added in iOS Settings). Bubble reads event **times only**, never titles.
  "Tomorrow" shows your real busy times and the focus blocks Bubble found in the gaps.
- **Notifications** (end of onboarding, Settings · Notifications): a reminder 10 min before each focus block, and a
  note when a block ends with the coins earned. Off when "Before blocked hours" is off.
- Denied a permission? The screen says so and links to iOS Settings; setup still finishes.

## Time blocking
- Blocked hours you set (Mon–Fri 9–12 …) **start a focus session on their own** when they begin and end it when they're
  over (Home shows "Focus block on"). Ending early skips that block for the day.
- With a calendar connected, today's free gaps (9 AM–6 PM, 45–120 min, after a 10-min buffer) become extra focus blocks,
  re-planned every 30 minutes (`planFocusBlocks`).

## App blocking with an iOS Shortcut
Apps can't block other apps without Apple's Screen Time entitlement, so blocking is Wizard of Oz. To make it feel real
on a phone, an iOS Shortcuts automation opens Bubble's "This app is blocked" screen:
1. Shortcuts app → Automation → **+** → **App** → choose Instagram (and any other blocked apps) → **Is Opened** →
   **Run Immediately**.
2. Action: **Open URLs** →
   `cs147l-26au-bubble://home/blocked-app?app=instagram&source=shortcut` (development build), or in Expo Go
   `exp://<your laptop IP>:8081/--/home/blocked-app?app=instagram&source=shortcut` (the IP from `npm start`).
3. During a focus block, opening Instagram jumps to the shield and counts one blocked-app open (the duck loses 3).
   Outside focus, or for an app that isn't blocked, Bubble says it's free to use.
Turn the automation on for demos; iOS runs it every time the app opens.

## Wizard of Oz (not real in the prototype)
- **App blocking**: the shield above is ours, not iOS Screen Time; the Shortcut only redirects.
- **Bluetooth duck pairing** in onboarding always succeeds; the real link is Wi-Fi (The physical duck, above).
- **Time spent in blocked apps**: sessions count the full time as focused; only blocked-app *opens* lower health.
- Without Supabase keys the phone-only build shows 3 sample weeks; on the web build, contacts and calendars are the
  sample lists (no device access in a browser).

## AI use (A8 allows it if credited)
Backend, Supabase schema, duck firmware, and the phone-data/time-blocking code were written with help from Claude
(Anthropic), reviewed and tested by the team.
