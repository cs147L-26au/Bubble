// The app's "backend" as a React context: wrap the app in <BubbleProvider>,
// then any screen can call useBubble() to read data and save changes.
//
//   const { state, health, actions } = useBubble();
//   actions.setBlockedApps(['instagram', 'tiktok']);

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BubbleState, DayOfWeek, DuckHealth, FocusBlock, FocusSession, FocusSettings } from './types';
import { initialState, loadState, resetState, saveState } from './storage';
import { computeDuckHealth } from './duckHealth';

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** The focus block covering `now`, if any. */
export function currentBlock(blocks: FocusBlock[], now = new Date()): FocusBlock | undefined {
  const day = now.getDay() as DayOfWeek;
  const minute = now.getHours() * 60 + now.getMinutes();
  return blocks.find((b) => b.days.includes(day) && minute >= b.startMinute && minute < b.endMinute);
}

/** Minutes focused today, from logged sessions. */
export function focusedMinutesToday(sessions: FocusSession[], now = new Date()): number {
  const today = now.toDateString();
  return sessions
    .filter((s) => new Date(s.start).toDateString() === today)
    .reduce((sum, s) => sum + s.focusedMinutes, 0);
}

interface BubbleActions {
  // Task 1: onboarding
  createAccount(name: string, email: string): void;
  setDuckConnection(c: 'unpaired' | 'pairing' | 'paired'): void;
  completeOnboarding(): void;
  // Task 1 + Task 2: settings
  setBlockedApps(ids: string[]): void;
  setAllowedApps(ids: string[]): void;
  setAllowedContacts(ids: string[]): void;
  setFocusBlocks(blocks: FocusBlock[]): void;
  setUseCalendar(on: boolean): void;
  // Home: start / pause / end a focus session (HE #33, #57)
  startSession(minutes: number): void;
  pauseSession(minutes: number): void;
  resumeSession(): void;
  endSession(): void;
  // Task 3 + duck
  logSession(s: Omit<FocusSession, 'id'>): void;
  setAccessories(items: string[]): void;
  // Testing
  resetAll(): Promise<void>;
}

interface BubbleContextValue {
  ready: boolean;
  state: BubbleState;
  health: DuckHealth;
  activeBlock: FocusBlock | undefined;
  actions: BubbleActions;
}

const BubbleContext = createContext<BubbleContextValue | null>(null);

export function BubbleProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<BubbleState>(initialState);
  const [ready, setReady] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      setReady(true);
    });
    // re-render every minute so "focus time now" and timers stay current
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  // Every change is saved to the phone right away.
  const update = useCallback((fn: (s: BubbleState) => BubbleState) => {
    setState((prev) => {
      const next = fn(prev);
      saveState(next).catch(() => {});
      return next;
    });
  }, []);

  const setSettings = useCallback(
    (patch: Partial<FocusSettings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
    [update],
  );

  const actions = useMemo<BubbleActions>(
    () => ({
      createAccount: (name, email) =>
        update((s) => ({ ...s, user: { id: uid('user'), name, email, createdAt: new Date().toISOString() } })),
      setDuckConnection: (c) => update((s) => ({ ...s, duck: { ...s.duck, connection: c } })),
      completeOnboarding: () => update((s) => ({ ...s, onboardingComplete: true })),
      setBlockedApps: (ids) => setSettings({ blockedAppIds: ids }),
      setAllowedApps: (ids) => setSettings({ allowedAppIds: ids }),
      setAllowedContacts: (ids) => setSettings({ allowedContactIds: ids }),
      setFocusBlocks: (blocks) => setSettings({ focusBlocks: blocks }),
      setUseCalendar: (on) => setSettings({ useCalendar: on }),
      startSession: (minutes) =>
        update((s) => ({ ...s, activeSession: { start: new Date().toISOString(), plannedMinutes: minutes } })),
      pauseSession: (minutes) =>
        update((s) =>
          s.activeSession
            ? { ...s, activeSession: { ...s.activeSession, pausedUntil: new Date(Date.now() + minutes * 60_000).toISOString() } }
            : s,
        ),
      resumeSession: () =>
        update((s) => (s.activeSession ? { ...s, activeSession: { ...s.activeSession, pausedUntil: undefined } } : s)),
      endSession: () =>
        update((s) => {
          if (!s.activeSession) return s;
          const start = new Date(s.activeSession.start);
          const end = new Date();
          const minutes = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
          // Hard-coded: a real build would subtract time spent in blocked apps.
          const session: FocusSession = {
            id: uid('session'),
            start: start.toISOString(),
            end: end.toISOString(),
            plannedMinutes: s.activeSession.plannedMinutes,
            focusedMinutes: Math.min(minutes, s.activeSession.plannedMinutes),
            distractedMinutes: 0,
          };
          return { ...s, activeSession: null, sessions: [...s.sessions, session] };
        }),
      logSession: (sess) => update((s) => ({ ...s, sessions: [...s.sessions, { ...sess, id: uid('session') }] })),
      setAccessories: (items) => update((s) => ({ ...s, duck: { ...s.duck, accessories: items } })),
      resetAll: async () => setState(await resetState()),
    }),
    [update, setSettings],
  );

  const health = useMemo(() => computeDuckHealth(state.sessions), [state.sessions]);
  const activeBlock = currentBlock(state.settings.focusBlocks);

  return (
    <BubbleContext.Provider value={{ ready, state, health, activeBlock, actions }}>{children}</BubbleContext.Provider>
  );
}

export function useBubble(): BubbleContextValue {
  const ctx = useContext(BubbleContext);
  if (!ctx) throw new Error('useBubble must be used inside <BubbleProvider>');
  return ctx;
}
