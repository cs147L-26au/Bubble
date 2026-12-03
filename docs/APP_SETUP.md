# Bubble (CS147 · Autumn 2026)

React Native + Expo Router app. This first pass has the app shell, local backend,
the full onboarding flow, Home, and the tab bar. Colors follow the team's new design
(cream / beige hero, pastel stat cards, dark active tab).

## Run it

```bash
npx expo install @react-native-async-storage/async-storage @expo/vector-icons
npx expo start           # press i (iOS sim), a (Android), or scan the QR with Expo Go
```

To test onboarding again: Settings tab → **Start over (testing)**.

## Where things live

```
src/app/
  _layout.tsx            providers + stack
  index.tsx              sends you to onboarding or Home
  (onboarding)/          welcome → account → pair → block → hours → people → tutorial
  (tabs)/                index (Home), progress, duck, settings  ← progress/duck/settings are placeholders
src/  (app/ routes live in src/app)
  theme/                 colors, radius, spacing, text styles — change colors here only
  components/            Duck, TabBar, shared UI (Button, StepHeader, SelectRow, …)
  data/
    BubbleStore.tsx      the "backend": state + actions (useBubble())
    storage.ts           saves to AsyncStorage on the phone
    duckHealth.ts        duck score from focus + rest + streak
    sampleData.ts        apps, contacts, 3 weeks of sample sessions
```

Use it from any screen:

```tsx
const { state, health, activeBlock, actions } = useBubble();
health.score            // 0–100, also health.focus, health.rest, health.streakDays, health.mood
actions.startSession(50)
actions.setBlockedApps(['instagram', 'tiktok'])
```

## Wizard of Oz (not real yet)

- Duck pairing finds a duck after 3 seconds.
- App blocking and calendar are saved but don't actually block or read anything.
- Stats start with 3 weeks of sample sessions so charts aren't empty.

## Heuristic-evaluation fixes already built in

Onboarding: step counter + back on every step (#1, #4), equal-weight hour options and
start/end time pickers instead of tapping every hour (#6, #36), schedule summary (#20),
blocked vs. allowed explained up front and conflict warning (#5, #12), skippable
tutorial with different duck looks (#13, #21), pairing help after 8 s (#16, #18).
Home: start / pause / end focus (#33, #57), duck-connection badge (#55),
tab bar on every main screen (#51).
