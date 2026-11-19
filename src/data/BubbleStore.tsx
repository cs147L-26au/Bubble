// The app's backend as a React context: wrap the app in <BubbleProvider>,
// then any screen can call useBubble() to read data and save changes.
//
// Offline-first: every change is applied and saved on the phone immediately (AsyncStorage),
// marked dirty, then pushed to Supabase in the background (cloud.ts). Failed pushes stay
// marked and are retried, so nothing is lost without signal. With no Supabase keys the
// app runs local-only.
//
//   const { state, health, actions } = useBubble();
//   actions.setBlockedApps(['instagram', 'tiktok']);

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { BubbleState, DayOfWeek, DuckHealth, FocusBlock, FocusSession, FocusSettings, ItemCategory, SyncState } from './types';
import { CLEAN_SYNC, DEFAULT_DUCK, DEFAULT_SETTINGS, initialState, loadState, resetState, saveState } from './storage';
import { pullAll, pushChanges } from './cloud';
import { cloudEnabled, supabase } from './supabase';
import { computeDuckHealth } from './duckHealth';

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** The focus block covering `now`, if any. */
export function currentBlock(blocks: FocusBlock[], now = new Date()): FocusBlock | undefined {
  const day = now.getDay() as DayOfWeek;
  const minute = now.getHours() * 60 + now.getMinutes();
  const yesterday = ((day + 6) % 7) as DayOfWeek;
  return blocks.find((block) => {
    const { days, startMinute, endMinute } = block;
    if (endMinute >= startMinute) {
      return days.includes(day) && minute >= startMinute && minute < endMinute;
    }
    return (days.includes(day) && minute >= startMinute) ||
      (days.includes(yesterday) && minute < endMinute);
  });
}

/** Minutes focused today, from logged sessions. */
export function focusedMinutesToday(sessions: FocusSession[], now = new Date()): number {
  const today = now.toDateString();
  return sessions
    .filter((s) => new Date(s.start).toDateString() === today)
    .reduce((sum, s) => sum + s.focusedMinutes, 0);
}

/** The next focus block later today, if any (for "Next focus block at 10:00 AM"). */
export function nextBlockToday(settings: FocusSettings, now = new Date()): FocusBlock | undefined {
  if (!settings.blockingEnabled) return undefined;
  const day = now.getDay() as DayOfWeek;
  const minute = now.getHours() * 60 + now.getMinutes();
  return settings.focusBlocks
    .filter((b) => b.days.includes(day) && b.startMinute > minute)
    .sort((a, b) => a.startMinute - b.startMinute)[0];
}

/** Focused minutes per day for the last `days` days, oldest first. */
export function dailyFocus(sessions: FocusSession[], days: number, now = new Date()): number[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (days - 1 - i));
    const key = d.toDateString();
    return sessions.filter((s) => new Date(s.start).toDateString() === key).reduce((n, s) => n + s.focusedMinutes, 0);
  });
}


type Mark = { profile?: boolean; settings?: boolean; duck?: boolean; sessionId?: string };
export type AuthResult = { ok: true; needsConfirmation?: boolean; onboarded?: boolean } | { ok: false; error: string };

/** Coins the duck earns for a finished session: 1 per 10 focused minutes. */
export const coinsFor = (focusedMinutes: number) => Math.floor(focusedMinutes / 10);

interface BubbleActions {
  // Accounts (Supabase Auth when configured, local otherwise)
  signUp(name: string, email: string, password: string): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  resetPassword(email: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Local-only account (no Supabase). Kept for older screens. */
  createAccount(name: string, email: string): void;
  // Onboarding + settings
  setDuckConnection(c: 'unpaired' | 'pairing' | 'paired'): void;
  completeOnboarding(): void;
  setBlockedApps(ids: string[], blockingEnabled?: boolean): void;
  setAllowedApps(ids: string[]): void;
  setAllowedContacts(ids: string[]): void;
  setFocusBlocks(blocks: FocusBlock[]): void;
  setUseCalendar(on: boolean): void;
  setBlockingEnabled(on: boolean): void;
  setCalendars(ids: string[]): void;
  // Focus sessions (HE #33, #57)
  startSession(minutes: number): void;
  pauseSession(minutes: number): void;
  resumeSession(): void;
  endSession(): number; // returns coins earned
  logSession(s: Omit<FocusSession, 'id'>): void;
  // My duck
  setAccessories(items: string[]): void;
  buyItem(id: string, price: number): boolean;
  wearItem(category: ItemCategory, id: string | undefined): void;
  // Sync + testing
  syncNow(): Promise<void>;
  resetAll(): Promise<void>;
}

interface BubbleContextValue {
  ready: boolean;
  state: BubbleState;
  health: DuckHealth;
  healthYesterday: DuckHealth;
  activeBlock: FocusBlock | undefined;
  nextBlock: FocusBlock | undefined;
  cloud: boolean;   // Supabase keys present
  syncing: boolean;
  actions: BubbleActions;
}

export function hasPendingSync(sync: SyncState): boolean {
  return Object.values(sync.dirty).some(Boolean) || sync.unsyncedSessionIds.length > 0;
}

const BubbleContext = createContext<BubbleContextValue | null>(null);

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
}

export function BubbleProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<BubbleState>(initialState);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const flushing = useRef(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      setReady(true);
    });
    // re-render every minute so "focus time now" stays current, and retry any failed sync
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    const sub = AppState.addEventListener('change', (a) => a === 'active' && setTick((n) => n + 1));
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);

  /** Apply a change, save it on the phone, and mark what needs to reach Supabase. */
  const update = useCallback((fn: (s: BubbleState) => BubbleState, mark: Mark = {}) => {
    setState((prev) => {
      let next = fn(prev);
      if (next.user?.cloud && (mark.profile || mark.settings || mark.duck || mark.sessionId)) {
        const d = next.sync.dirty;
        next = {
          ...next,
          sync: {
            ...next.sync,
            dirty: { profile: d.profile || !!mark.profile, settings: d.settings || !!mark.settings, duck: d.duck || !!mark.duck },
            unsyncedSessionIds: mark.sessionId ? [...next.sync.unsyncedSessionIds, mark.sessionId] : next.sync.unsyncedSessionIds,
          },
        };
      }
      saveState(next).catch(() => {});
      return next;
    });
  }, []);

  /** Push dirty data. Safe to call any time; only one push runs at once. */
  const flush = useCallback(async (manual = false) => {
    const s = stateRef.current;
    const pending = hasPendingSync(s.sync);
    if (!supabase || !s.user?.cloud || (!pending && !manual) || flushing.current) return;
    flushing.current = true;
    setSyncing(true);
    const sentIds = s.sync.unsyncedSessionIds;
    let result: SyncState;
    try {
      if (pending) {
        result = await pushChanges(s);
      } else {
        const { error } = await supabase.from('settings').select('user_id').eq('user_id', s.user.id).maybeSingle();
        if (error) throw error;
        result = { ...s.sync, error: null, lastSyncedAt: new Date().toISOString() };
      }
    } catch (error) {
      result = { ...s.sync, error: errMsg(error) };
    }
    flushing.current = false;
    setSyncing(false);
    setState((prev) => {
      if (prev.user?.id !== s.user?.id || !prev.user?.cloud) return prev;
      if (result.error && result.error === prev.sync.error) return prev;
      // Keep anything that changed while the push was in flight.
      const changedSince = prev.sync !== s.sync;
      const next: BubbleState = changedSince
        ? {
            ...prev,
            sync: result.error
              ? { ...prev.sync, error: result.error }
              : { ...prev.sync, error: null, lastSyncedAt: result.lastSyncedAt, unsyncedSessionIds: prev.sync.unsyncedSessionIds.filter((id) => !sentIds.includes(id)) },
          }
        : { ...prev, sync: result };
      saveState(next).catch(() => {});
      return next;
    });
  }, []);

  // Push shortly after each change, and retry on the minute tick / app foreground.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => void flush(), 800);
    return () => clearTimeout(t);
  }, [ready, state.sync, tick, flush]);

  const setSettings = useCallback(
    (patch: Partial<FocusSettings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }), { settings: true }),
    [update],
  );
  const setDuck = useCallback((fn: (d: BubbleState['duck']) => BubbleState['duck']) => update((s) => ({ ...s, duck: fn(s.duck) }), { duck: true }), [update]);

  const actions = useMemo<BubbleActions>(
    () => ({
      signUp: async (name, email, password) => {
        if (!supabase) {
          update((s) => ({ ...s, user: { id: uid('user'), name, email, createdAt: new Date().toISOString() } }));
          return { ok: true };
        }
        try {
          const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
          if (error) return { ok: false, error: error.message };
          if (!data.user) return { ok: false, error: 'Could not create the account. Try again.' };
          const id = data.user.id;
          // A new account uploads what is already on the phone (settings, duck), not the sample history.
          update(
            (s) => ({ ...s, user: { id, name, email, createdAt: new Date().toISOString(), cloud: !!data.session }, sync: CLEAN_SYNC }),
            { profile: true, settings: true, duck: true },
          );
          return { ok: true, needsConfirmation: !data.session };
        } catch (e) {
          return { ok: false, error: `Couldn't reach the server. ${errMsg(e)}` };
        }
      },
      signIn: async (email, password) => {
        if (!supabase) return { ok: false, error: 'Log in needs the Supabase keys in .env. Create an account instead.' };
        try {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (error || !data.user) return { ok: false, error: error?.message ?? 'Wrong email or password.' };
          const remote = await pullAll(data.user.id);
          const name = remote.name ?? (data.user.user_metadata?.name as string | undefined) ?? email.split('@')[0];
          update((s) => ({
            ...s,
            user: { id: data.user.id, name, email, createdAt: data.user.created_at, cloud: true },
            onboardingComplete: remote.onboarded,
            settings: remote.settings ?? DEFAULT_SETTINGS,
            duck: { ...DEFAULT_DUCK, ...s.duck, ...remote.duck },
            // real history from the server, plus the sample weeks so charts are never empty in the prototype
            sessions: [...s.sessions.filter((x) => x.id.startsWith('sample-')), ...remote.sessions],
            sync: { ...CLEAN_SYNC, lastSyncedAt: new Date().toISOString() },
          }));
          return { ok: true, onboarded: remote.onboarded };
        } catch (e) {
          return { ok: false, error: `Couldn't load your data. ${errMsg(e)}` };
        }
      },
      resetPassword: async (email) => {
        if (!supabase) return { ok: false, error: 'Password reset is available for cloud accounts only.' };
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(email);
          return error ? { ok: false, error: error.message } : { ok: true };
        } catch (e) {
          return { ok: false, error: `Couldn't send the reset email. ${errMsg(e)}` };
        }
      },
      signOut: async () => {
        await flush(); // try to save anything pending first
        if (supabase) await supabase.auth.signOut().catch(() => {});
        setState(await resetState());
      },
      createAccount: (name, email) =>
        update((s) => ({ ...s, user: { id: uid('user'), name, email, createdAt: new Date().toISOString() } }), { profile: true }),
      setDuckConnection: (c) => setDuck((d) => ({ ...d, connection: c })),
      completeOnboarding: () => update((s) => ({ ...s, onboardingComplete: true }), { profile: true, settings: true, duck: true }),
      setBlockedApps: (ids, blockingEnabled) => setSettings({ blockedAppIds: ids, ...(blockingEnabled === undefined ? {} : { blockingEnabled }) }),
      setAllowedApps: (ids) => setSettings({ allowedAppIds: ids }),
      setAllowedContacts: (ids) => setSettings({ allowedContactIds: ids }),
      setFocusBlocks: (blocks) => setSettings({ focusBlocks: blocks }),
      setUseCalendar: (on) => setSettings({ useCalendar: on }),
      setBlockingEnabled: (on) => setSettings({ blockingEnabled: on }),
      setCalendars: (ids) => setSettings({ calendarIds: ids }),
      startSession: (minutes) => update((s) => ({ ...s, activeSession: { start: new Date().toISOString(), plannedMinutes: minutes } })),
      pauseSession: (minutes) =>
        update((s) =>
          s.activeSession ? { ...s, activeSession: { ...s.activeSession, pausedUntil: new Date(Date.now() + minutes * 60_000).toISOString() } } : s,
        ),
      resumeSession: () => update((s) => (s.activeSession ? { ...s, activeSession: { ...s.activeSession, pausedUntil: undefined } } : s)),
      endSession: () => {
        const a = stateRef.current.activeSession;
        if (!a) return 0;
        const start = new Date(a.start);
        const end = new Date();
        const minutes = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
        // Wizard of Oz: a real build would subtract time spent in blocked apps.
        const session: FocusSession = {
          id: uid('session'),
          start: start.toISOString(),
          end: end.toISOString(),
          plannedMinutes: a.plannedMinutes,
          focusedMinutes: Math.min(minutes, a.plannedMinutes),
          distractedMinutes: 0,
        };
        const coins = coinsFor(session.focusedMinutes);
        update(
          (s) => ({ ...s, activeSession: null, sessions: [...s.sessions, session], duck: { ...s.duck, coins: s.duck.coins + coins } }),
          { sessionId: session.id, duck: coins > 0 },
        );
        return coins;
      },
      logSession: (sess) => {
        const id = uid('session');
        update((s) => ({ ...s, sessions: [...s.sessions, { ...sess, id }] }), { sessionId: id });
      },
      setAccessories: (items) => setDuck((d) => ({ ...d, accessories: items })),
      buyItem: (id, price) => {
        const d = stateRef.current.duck;
        if (d.coins < price || d.owned.includes(id)) return false;
        setDuck((x) => ({ ...x, coins: x.coins - price, owned: [...x.owned, id] }));
        return true;
      },
      wearItem: (category, id) => setDuck((d) => ({ ...d, wearing: { ...d.wearing, [category]: id } })),
      syncNow: () => flush(true),
      resetAll: async () => {
        if (supabase) await supabase.auth.signOut().catch(() => {});
        setState(await resetState());
      },
    }),
    [update, setSettings, setDuck, flush],
  );

  const health = useMemo(() => computeDuckHealth(state.sessions), [state.sessions]);
  const healthYesterday = useMemo(() => computeDuckHealth(state.sessions, new Date(Date.now() - 86_400_000)), [state.sessions]);
  const activeBlock = state.settings.blockingEnabled ? currentBlock(state.settings.focusBlocks) : undefined;

  return (
    <BubbleContext.Provider
      value={{ ready, state, health, healthYesterday, activeBlock, nextBlock: nextBlockToday(state.settings), cloud: cloudEnabled, syncing, actions }}
    >
      {children}
    </BubbleContext.Provider>
  );
}

export function useBubble(): BubbleContextValue {
  const ctx = useContext(BubbleContext);
  if (!ctx) throw new Error('useBubble must be used inside <BubbleProvider>');
  return ctx;
}
