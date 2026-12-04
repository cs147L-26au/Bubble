# Bubble

**Be incredibly focused.** Bubble is an iPhone app and a small physical duck that help you protect your focus.
You choose which apps to block and who can still reach you. Bubble then runs focus sessions around your calendar.
The duck's health shows how your focus and rest are going: it looks healthier when you stay on track and sicker
when you open distracting apps.

CS 147 (Stanford, Autumn 2026) · Design for Meaningful Work · Team: Sofia I., Quynh N., Tasmia A., Aditi G.
Project website: https://web.stanford.edu/class/cs147/projects/DesignforMeaningfulWork/Bubble/

Built with Expo SDK 58 (React Native + TypeScript, Expo Router), Supabase (accounts, database, Edge Functions) and
an ESP32 for the duck.

---

## Quick start (about 5 minutes)

You need:

- **Node.js 22** (the exact version is in `.nvmrc`: 22.23.3) and npm. With [nvm](https://github.com/nvm-sh/nvm):
  `nvm install && nvm use` in the project folder.
- **Git**
- An iPhone with **Expo Go** from the App Store. It must support **SDK 58**.
- The phone and the computer on the **same Wi-Fi network**

```sh
git clone https://github.com/cs147L-26au/Bubble.git
cd Bubble
npm ci            # installs the exact versions in package-lock.json (npm install also works)
npm start         # starts the Expo server and shows a QR code
```

Scan the QR code with the iPhone camera. Bubble opens in Expo Go.

**You don't need a `.env` file.** The app already has the address and public key of our Supabase project, so it
connects to the real backend straight away. (That key is meant to be public. Row-level security in the database
protects each user's data.)

### First run

1. Create an account with an email address and a password. Email confirmation is off, so you can sign in straight
   away.
2. Go through setup: choose apps to block, set your blocked hours, connect your calendar (optional), choose who can
   reach you, and pair a duck.
   **No duck?** Skip pairing, or pretend to be one with the duck simulator (see
   [Optional: the physical duck](#optional-the-physical-duck)).
3. To see charts and duck health with data in them, open **Settings → Account → Add demo history**. It adds
   3 weeks of sample focus sessions and sleep to the account you're signed in to.

### If the QR code doesn't connect

- If your network blocks phone-to-laptop connections (common on campus Wi-Fi), use a tunnel:
  `npm run start:tunnel`
- If `npm ci` or `npm start` fails, check `node -v`. It must print v22.x.
- If Expo Go says the project needs a newer SDK, update Expo Go from the App Store.

---

## What's real and what's Wizard of Oz

Most of Bubble works for real: accounts, cloud sync, focus sessions, duck health (calculated from real sessions
and duck signals), contacts, calendars, focus-block reminders, automatic focus sessions, the notifications inbox,
duck pairing and deleting an account.

These parts are faked or limited because iOS doesn't let ordinary apps do them:

- **App blocking on iPhone.** Only apps that Apple approves can use Screen Time to block other apps. Bubble uses an
  iOS Shortcuts automation instead, the same approach One Sec uses. During focus, that automation sends you to
  Bubble's own block screen.
- **Which apps you can block.** You pick from a fixed list, because iOS doesn't let apps read which apps are
  installed.
- **Time spent in blocked apps on the phone.** Bubble can't measure this. It counts each time you open a blocked
  app instead. Time on the **computer** is measured for real by the Mac tracker (see below).
- **Sample data.** Pairing while signed out, and contacts and calendars on the web build, use sample data.

---

## Optional extras

None of these are needed to try the app. [`BUBBLE_SETUP.md`](BUBBLE_SETUP.md) has the full details for each.

### The `.env` file (only for the extras)

The extras below read settings from a `.env` file in the project folder. Git never commits this file. Create it
with only the lines you need:

```sh
# Your Bubble login (for npm run track and npm run setup-blocking)
BUBBLE_EMAIL=you@stanford.edu
BUBBLE_PASSWORD=your-bubble-password

# Only for the duck simulator
EXPO_PUBLIC_SUPABASE_URL=https://omqlzjktrpdqwjddunqg.supabase.co
DUCK_ID=duck-001
DUCK_SECRET=code-from-the-sticker
```

> **Careful:** if you copy `.env.example` instead, delete or fill in its two `EXPO_PUBLIC_SUPABASE_…` lines.
> Otherwise the app tries to connect to the placeholder project `YOUR-PROJECT.supabase.co` and sign-in fails.
> Restart `npm start` after you change `.env`.

### Block distracting apps on the iPhone

In the app, open **Settings → Block apps on this iPhone** and follow the steps. To set it up faster from a Mac, add
your Bubble login to `.env` and run:

```sh
npm run setup-blocking
```

This builds a **"Bubble Check"** Shortcut that already contains your personal link. Add it on the iPhone, then
create an automation in Shortcuts that runs it when Instagram, TikTok or another app is opened.

### Track computer time (Mac)

Add your Bubble login to `.env`, then run:

```sh
npm run track             # leave it running; Ctrl+C stops it
```

The first time, macOS asks whether Terminal may control Chrome or Safari. Click **OK** so the tracker can see which
site is open.

Every few seconds it checks which app is in front and which site is open (site name only), then saves your
productive and distracting minutes to your account. During a focus session it also closes distracting tabs and
apps. It never takes screenshots or records keystrokes. To print one reading without sending anything, run
`npm run track -- --once`.

### Optional: the physical duck

The duck is an ESP32 with an RGB LED and a small OLED screen. [`hardware/README.md`](hardware/README.md) covers the
parts list, wiring, flashing the firmware and troubleshooting.

**No hardware?** You can simulate the duck. Put the duck simulator lines in `.env`, using the ID and code of a duck
that is registered in Supabase. Then run:

```sh
node scripts/duck-sim.mjs button   # press the duck's button (pairs it, or starts or ends a focus session)
node scripts/duck-sim.mjs night    # a night of sleep on the duck
node scripts/duck-sim.mjs break    # a screen break
```

### Use your own Supabase project

To use your own backend instead of ours:

1. Create a free project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run `supabase/schema.sql`, then `supabase/health_and_duck.sql`.
3. Deploy the Edge Functions with the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```sh
   supabase functions deploy duck-signal --no-verify-jwt   # the duck signs in with its own secret
   supabase functions deploy focus-gate --no-verify-jwt    # the iPhone Shortcut signs in with a private link
   supabase functions deploy delete-account                # the app calls it with the user's login token
   ```
4. Go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**.
5. Add your project URL and anon key to `.env` as `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Both are under **Project Settings → API**.
6. Restart `npm start`.

---

## Project structure

```text
src/
  app/                 screens (Expo Router: each file is a route)
    (onboarding)/      welcome, account, apps, hours, calendar, people, pair, tutorial …
    (tabs)/            Home, Progress, Duck, Settings
    home/ settings/ duck/   the screens those tabs open
  components/          shared UI (Duck, TabBar, buttons, rows …)
  data/
    BubbleStore.tsx    app state and actions; screens call useBubble()
    cloud.ts           offline-first sync to Supabase
    duckHealth.ts      the duck health score (focus, rest, streak)
    device.ts          contacts, calendars and notifications
    supabase.ts        Supabase client
  theme/               colors, type and spacing
supabase/              database schema and Edge Functions (duck-signal, focus-gate, delete-account)
hardware/              duck firmware (ESP32) and wiring guide
scripts/               Mac tracker, duck simulator, iPhone blocking setup
```

## Checks

```sh
npm run typecheck
npx expo install --check
```

---

## For the team: development builds

Our development build has the same identifiers as the class Expo project (`cs147l-26au/bubble`). Once it's
installed on your phone, start the server for it instead of Expo Go:

```sh
npm run start:dev          # or npm run start:dev:tunnel
```

The build leader makes new builds with their own invited Expo account:

```sh
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform ios   # dev app that loads code from npm run start:dev
npx eas-cli@latest build --profile preview --platform ios       # standalone build for testing
```

A preview build replaces the development app on that phone. Rebuild after you add a native library or change
`app.json`. For simulators and Android, see the profiles in `eas.json` and Expo's
[development builds guide](https://docs.expo.dev/develop/development-builds/introduction/).

Never commit `.env`, `hardware/duck_client/secrets.h`, or signing files. `.gitignore` already excludes them.

## AI use

Claude (Anthropic) helped write the backend, the Supabase schema, the duck firmware, and the code for phone data
and time blocking. The team reviewed and tested all of it.
