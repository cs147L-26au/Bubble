# Bubble — run it

## 1. Install
```sh
git clone https://github.com/cs147L-26au/Bubble.git
cd Bubble
npm ci          # or: npm install
```

## 2. The cloud backend (already connected)
The app has our Supabase project's address and public key built in (`src/data/supabase.ts`), so everyone's app
uses the same real backend with no `.env`. (The anon key is public by design; row-level security protects the data.)
To set up a fresh Supabase project instead:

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

## Focus sessions block apps on the phone and the Mac (One Sec style)
A focus session starts from **Start** on Home, a focus block, or **the duck's button** (the `duck-signal` function
turns focus on for 50 minutes in Supabase `focus_gate`, or off if it was on, so it works even with the app closed).
While focus is on:
- **iPhone:** an iOS Shortcuts automation asks the `focus-gate` Edge Function before a distracting app opens, and
  only during focus does it open Bubble's block screen: a 5-second breath, then **Back to focus** or **Open anyway
  for 5 min**. Each block counts as a blocked-app open (the duck loses health). Set-up steps and your private link:
  **Settings → Block apps on this iPhone**.
  **Fastest setup:** on the Mac, run `npm run setup-blocking` (uses BUBBLE_EMAIL / BUBBLE_PASSWORD in `.env`). It
  builds a signed **"Bubble Check"** Shortcut with your link inside and opens it: click Add Shortcut, then AirDrop
  `~/Downloads/Bubble Check.shortcut` to the iPhone (or let iCloud sync it) and tap Add Shortcut there too.
  Then on the iPhone: Shortcuts → Automation → + → App → (Instagram, TikTok, …) → Is Opened → Run Immediately →
  Next → **Bubble Check**. (By hand, the Shortcut is: *Get Contents of URL* (your link) → *If* Contents of URL has
  any value → *Open URLs* (Contents of URL).)
- **Mac:** `npm run track` closes distracting browser tabs and quits distracting apps, with a notification.
- **Notifications:** a Focus named **Bubble** (Settings → Focus) allows only the people and apps you picked in Bubble.
  On the Mac, make two Shortcuts, **Bubble Focus On** / **Bubble Focus Off** (action: *Set Focus* → Bubble On/Off);
  the tracker runs them when focus starts/ends. With **Share Across Devices**, the iPhone follows.

Apple only lets approved apps block other apps directly (Screen Time entitlement); One Sec uses the same Shortcuts
approach.

## Duck pairing (real)
Setup → "Looking for your duck…" → **press the duck's button**. An unpaired duck that sends a `button` signal is
findable for 2 minutes; the app finds it and "Pair This Duck" links it to your account. No hardware yet?
`node scripts/duck-sim.mjs button` while the screen is looking. (Settings → Duck & device → Link over Wi-Fi with the
ID + code still works too.) Signed out, pairing stays pretend so the walkthrough never gets stuck.

## Mac tracker: computer "Screen Time" (`scripts/mac-tracker.mjs`)
Real computer data for the Focus score, from the MacBook the duck is plugged into.
1. Add your Bubble login to `.env`: `BUBBLE_EMAIL=...` and `BUBBLE_PASSWORD=...`
2. Run `npm run track` and leave it running (Ctrl+C stops it and saves).
3. The first time, macOS asks if Terminal may control Chrome / Safari: click **OK** so it can read which site is open.

Every 5 seconds it checks the app in front, the website (site name only, e.g. `youtube.com`, never the full URL)
when that app is a browser, and whether the mouse/keyboard has been idle for 1+ minute. Each minute it saves today's
minutes per app/site to Supabase `computer_usage` as **productive**, **distracting**, **neutral** or **idle**
(lists at the top of the script; add your own with `BUBBLE_PRODUCTIVE` / `BUBBLE_DISTRACTING`).
The app picks it up within a minute: Home shows **Today on your computer**, and **Focus** becomes the average of
focus-session quality and the share of active computer time spent on productive apps/sites (from 15 active minutes).
`npm run track -- --once` prints one reading without sending anything.

Privacy choice: no screenshots or screen recording, and no keystrokes, only app name, site name and idle time.

## Wizard of Oz (not real in the prototype)
- **App blocking on iPhone**: the shield is ours, not iOS Screen Time (Apple only gives that to approved apps); the
  Shortcut sends you to Bubble during focus, like One Sec. Bubble can't close other iPhone apps.
- **Which apps you can block**: a fixed list. iOS doesn't let apps read the phone's installed apps.
- **Time spent in blocked apps on the phone**: not measured (iOS Screen Time is locked to Apple-approved apps); only
  blocked-app *opens* (from the Shortcut) lower health. Computer time *is* measured, by the Mac tracker above.
- **Pairing when signed out**, and contacts/calendars on the **web build** (a browser can't read them): sample data.

Everything else is real: accounts, sync, health from real sessions + duck signals, contacts, calendars, focus-block
reminders, automatic focus sessions, the notifications inbox (built from what happened), duck pairing, and
deleting an account (`delete-account` Edge Function removes all of its data).

## AI use (A8 allows it if credited)
Backend, Supabase schema, duck firmware, and the phone-data/time-blocking code were written with help from Claude
(Anthropic), reviewed and tested by the team.
