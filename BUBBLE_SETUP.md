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
2. SQL Editor → paste `supabase/schema.sql` → **Run**.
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
- Duck health (`src/data/duckHealth.ts`): focus quality weighted to the last ~2 days, rest, streak bonus.
- Coins: 1 coin per 10 focused minutes when a session ends; spent in My duck.
- External API: `src/data/quotes.ts` fetches a daily line from ZenQuotes (cached per day, built-in fallback offline).

## Wizard of Oz (not real in the prototype)
Duck pairing (always succeeds), app blocking, calendar access, sleep data, app-open counts, and 3 weeks of sample
focus sessions so charts are never empty. Sample sessions are never uploaded.
