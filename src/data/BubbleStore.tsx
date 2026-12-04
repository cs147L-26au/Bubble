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
import * as Linking from 'expo-linking';
import { AppState } from 'react-native';
import { BubbleState, CoinEvent, DayOfWeek, DuckDevice, DuckHealth, DuckSignal, FocusBlock, FocusSession, FocusSettings, HealthDay, ItemCategory, SyncState } from './types';
import { CLEAN_SYNC, DEFAULT_DUCK, DEFAULT_SETTINGS, initialState, loadState, resetState, saveState } from './storage';
import { claimDuck, claimPressedDuck, deleteAccount, findPressedDuck, listenToDuck, loadGate, pullAll, pullComputerUsage, pullDuck, pushChanges, saveGate, seedDemoHistory, unlockGate, unpairDuck } from './cloud';
import { cloudEnabled, supabase } from './supabase';
import { computeHealthDay, dayKey, restOptions } from './duckHealth';
import { busyTimes, loadCalendars, loadContacts, notificationPermission, notifyNow, Permission, planFocusBlocks, scheduleBlockReminders, setUpNotifications } from './device';
import { rememberContacts } from './sampleData';
import { formatMinute } from './format';
import { SHOP } from './sampleData';

const SIGNAL_KEEP_MS = 30 * 86_400_000;
/** Minutes of focus the duck's button starts (same as "Start" on Home). */
export const DUCK_BUTTON_MINUTES = 50;
/** What "Open anyway" on the block screen costs (coins come from finished focus sessions). */
export const OPEN_ANYWAY_COINS = 10;

/** Add signals (newest last), skipping ones already known and dropping ones older than 30 days. */
function mergeSignals(existing: DuckSignal[], incoming: DuckSignal[]): DuckSignal[] {
  const known = new Set(existing.map((x) => x.id));
  const cutoff = Date.now() - SIGNAL_KEEP_MS;
  return [...existing, ...incoming.filter((x) => !known.has(x.id) && x.type !== 'heartbeat')]
    .filter((x) => new Date(x.at).getTime() >= cutoff)
    .sort((a, b) => a.at.localeCompare(b.at));
}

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
export function nextBlockToday(settings: FocusSettings, now = new Date(), extra: FocusBlock[] = []): FocusBlock | undefined {
  if (!settings.blockingEnabled) return undefined;
  const day = now.getDay() as DayOfWeek;
  const minute = now.getHours() * 60 + now.getMinutes();
  return [...settings.focusBlocks, ...extra]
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


type Mark = { profile?: boolean; settings?: boolean; duck?: boolean; health?: boolean; sessionId?: string; signalId?: string };
export type DuckResult = { ok: true } | { ok: false; error: string };
export type AuthResult = { ok: true; needsConfirmation?: boolean; onboarded?: boolean } | { ok: false; error: string };

/** Coins the duck earns for a finished session: 1 per 10 focused minutes. */
export const coinsFor = (focusedMinutes: number) => Math.floor(focusedMinutes / 10);

interface BubbleActions {
  // Accounts (Supabase Auth when configured, local otherwise)
  signUp(name: string, email: string, password: string): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  resetPassword(email: string): Promise<AuthResult>;
  /** "Email sent again": send the sign-up confirmation a second time (A5 · Email sent again). */
  resendConfirmation(email: string): Promise<AuthResult>;
  /** A7 · Set a new password, after the reset link. */
  updatePassword(password: string, currentPassword?: string): Promise<AuthResult>;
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
  startSession(minutes: number, blockId?: string): void;
  pauseSession(minutes: number): void;
  resumeSession(): void;
  endSession(): number; // returns coins earned
  logSession(s: Omit<FocusSession, 'id'>): void;
  /** A blocked app was opened (from the phone's blocking layer; Wizard of Oz in the prototype). Lowers health. */
  recordBlockedAppOpen(appId: string): void;
  /** Block screen · "Open anyway": costs OPEN_ANYWAY_COINS, then lets blocked apps through for a few minutes
   *  (the Shortcut checks focus_gate). false = not enough coins. */
  unlockApps(minutes: number, appLabel: string): Promise<boolean>;
  // Physical duck (Supabase duck_devices / duck_signals)
  linkDuck(deviceId: string, code: string): Promise<DuckResult>;
  /** Setup "Looking for your duck…": a duck whose button was just pressed, if any. null = none yet. */
  findNearbyDuck(): Promise<{ id: string; name: string } | null>;
  pairNearbyDuck(deviceId: string): Promise<DuckResult>;
  /** Settings · Account · Delete account: removes the account and its data from Supabase, then this phone. */
  deleteAccount(): Promise<DuckResult>;
  markNotificationsSeen(): void;
  // Phone permissions + data (device.ts). Each shows the iOS sheet the first time.
  syncContacts(ask?: boolean): Promise<Permission>;
  syncCalendars(ask?: boolean): Promise<Permission>;
  allowNotifications(): Promise<Permission>;
  unlinkDuck(): Promise<void>;
  loadDemoHistory(): Promise<DuckResult>;
  // My duck
  setAccessories(items: string[]): void;
  buyItem(id: string, price: number): boolean;
  wearItem(category: ItemCategory, id: string | undefined): void;
  /** B4b · Name your duck / Settings · Duck's name. */
  setDuckName(name: string): void;
  /** Settings · Notifications switch. */
  setNotificationPref(key: string, on: boolean): void;
  setComputerCategory(name: string, category: 'productive' | 'distracting' | 'neutral' | undefined): void;
  /** Rest score: count sleep or not, and the sleep target in minutes (HE #48). */
  setSleep(prefs: { track?: boolean; goalMinutes?: number }): void;
  // Sync + testing
  syncNow(): Promise<void>;
  resetAll(): Promise<void>;
}

interface BubbleContextValue {
  ready: boolean;
  state: BubbleState;
  health: DuckHealth;
  healthYesterday: DuckHealth;
  today: HealthDay;                       // health + today's numbers (sleep, breaks, opens…)
  yesterday: HealthDay;
  /** Health for the last `days` days, oldest first (today last). */
  history(days: number): HealthDay[];
  activeBlock: FocusBlock | undefined;
  /** Today's focus blocks: the ones you set, plus any planned from free calendar time. */
  todaysBlocks: FocusBlock[];
  nextBlock: FocusBlock | undefined;
  cloud: boolean;   // Supabase keys present
  syncing: boolean;
  actions: BubbleActions;
}

export function hasPendingSync(sync: SyncState): boolean {
  return Object.values(sync.dirty).some(Boolean) || sync.unsyncedSessionIds.length > 0 || (sync.unsyncedSignalIds?.length ?? 0) > 0;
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
      const health = !!(mark.health || mark.sessionId || mark.signalId);
      if (next.user?.cloud && (mark.profile || mark.settings || mark.duck || health)) {
        const d = next.sync.dirty;
        const sigs = next.sync.unsyncedSignalIds ?? [];
        next = {
          ...next,
          sync: {
            ...next.sync,
            dirty: { profile: d.profile || !!mark.profile, settings: d.settings || !!mark.settings, duck: d.duck || !!mark.duck, health: !!d.health || health },
            unsyncedSessionIds: mark.sessionId ? [...next.sync.unsyncedSessionIds, mark.sessionId] : next.sync.unsyncedSessionIds,
            unsyncedSignalIds: mark.signalId ? [...sigs, mark.signalId] : sigs,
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
    const sentSignalIds = s.sync.unsyncedSignalIds ?? [];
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
              : {
                  ...prev.sync,
                  error: null,
                  lastSyncedAt: result.lastSyncedAt,
                  unsyncedSessionIds: prev.sync.unsyncedSessionIds.filter((id) => !sentIds.includes(id)),
                  unsyncedSignalIds: (prev.sync.unsyncedSignalIds ?? []).filter((id) => !sentSignalIds.includes(id)),
                },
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
            (s) => ({
              ...s,
              user: { id, name, email, createdAt: new Date().toISOString(), cloud: !!data.session },
              sessions: s.sessions.filter((x) => !x.id.startsWith('sample-')),
              sync: CLEAN_SYNC,
            }),
            { profile: true, settings: true, duck: true, health: true },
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
            duck: { ...DEFAULT_DUCK, ...s.duck, ...remote.duck, ...(remote.device ? { connection: 'paired' as const } : {}) },
            // the account's real history (use "Add demo history" in Settings to seed an account for demos)
            sessions: remote.sessions,
            signals: mergeSignals([], remote.signals),
            healthHistory: remote.healthHistory,
            device: remote.device,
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
          const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: Linking.createURL('new-password') });
          return error ? { ok: false, error: error.message } : { ok: true };
        } catch (e) {
          return { ok: false, error: `Couldn't send the reset email. ${errMsg(e)}` };
        }
      },
      resendConfirmation: async (email) => {
        if (!supabase) return { ok: false, error: 'Resending the email needs a cloud account.' };
        try {
          const { error } = await supabase.auth.resend({ type: 'signup', email });
          return error ? { ok: false, error: error.message } : { ok: true };
        } catch (e) {
          return { ok: false, error: `Couldn't send the email again. ${errMsg(e)}` };
        }
      },
      updatePassword: async (password, currentPassword) => {
        if (!supabase) return { ok: false, error: 'Changing a password needs a cloud account.' };
        try {
          const email = stateRef.current.user?.email;
          if (currentPassword && email) {
            // Supabase has no "is this my old password?" call, so sign in again to check it.
            const { error: wrong } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
            if (wrong) return { ok: false, error: 'Current password is incorrect.' };
          }
          const { error } = await supabase.auth.updateUser({ password });
          if (error) return { ok: false, error: error.message };
          update((s) => (s.user ? { ...s, user: { ...s.user, passwordChangedAt: new Date().toISOString() } } : s), { profile: true });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: `Couldn't save the new password. ${errMsg(e)}` };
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
      startSession: (minutes, blockId) =>
        update((s) => ({ ...s, activeSession: { start: new Date().toISOString(), plannedMinutes: minutes, ...(blockId ? { blockId } : {}) } })),
      pauseSession: (minutes) =>
        update((s) =>
          s.activeSession ? { ...s, activeSession: { ...s.activeSession, pausedUntil: new Date(Date.now() + minutes * 60_000).toISOString() } } : s,
        ),
      resumeSession: () => update((s) => (s.activeSession ? { ...s, activeSession: { ...s.activeSession, pausedUntil: undefined } } : s)),
      endSession: () => {
        const a = stateRef.current.activeSession;
        if (!a) return 0;
        // Ended a block's session early: don't start it again until the block comes round next time.
        if (a.blockId) update((s) => ({ ...s, skippedBlock: `${dayKey(new Date())}:${a.blockId}` }));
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
        const startedAt = new Date(session.start);
        const endedAt = new Date(session.end);
        const event: CoinEvent = {
          id: uid('coin'),
          label: `Blocked hours kept · ${formatMinute(startedAt.getHours() * 60 + startedAt.getMinutes())} – ${formatMinute(endedAt.getHours() * 60 + endedAt.getMinutes())}`,
          amount: coins,
          at: endedAt.toISOString(),
        };
        update(
          (s) => ({
            ...s,
            activeSession: null,
            sessions: [...s.sessions, session],
            duck: { ...s.duck, coins: s.duck.coins + coins, coinEvents: coins > 0 ? [event, ...(s.duck.coinEvents ?? [])].slice(0, 30) : s.duck.coinEvents },
          }),
          { sessionId: session.id, duck: coins > 0 },
        );
        return coins;
      },
      recordBlockedAppOpen: (appId) => {
        const sig: DuckSignal = { id: uid('sig'), type: 'blocked_app_open', source: 'phone', at: new Date().toISOString(), value: { app: appId } };
        update((s) => ({ ...s, signals: mergeSignals(s.signals ?? [], [sig]) }), { signalId: sig.id });
      },
      unlockApps: async (minutes, appLabel) => {
        if (stateRef.current.duck.coins < OPEN_ANYWAY_COINS) return false;
        const event: CoinEvent = { id: uid('coin'), label: `Opened ${appLabel} during focus`, amount: -OPEN_ANYWAY_COINS, at: new Date().toISOString() };
        setDuck((x) => ({ ...x, coins: x.coins - OPEN_ANYWAY_COINS, coinEvents: [event, ...(x.coinEvents ?? [])].slice(0, 30) }));
        const u = stateRef.current.user;
        if (u?.cloud) await unlockGate(u.id, minutes).catch(() => {});
        return true;
      },
      syncContacts: async (ask = true) => {
        const r = await loadContacts(ask);
        if (r.permission === 'granted') update((s) => ({ ...s, phoneContacts: r.contacts }));
        return r.permission;
      },
      syncCalendars: async (ask = true) => {
        const r = await loadCalendars(ask);
        if (r.permission === 'granted') update((s) => ({ ...s, phoneCalendars: r.calendars }));
        return r.permission;
      },
      allowNotifications: async () => {
        const p = await notificationPermission(true);
        setReminderTick((n) => n + 1);
        return p;
      },
      markNotificationsSeen: () => update((s) => ({ ...s, notificationsSeenAt: new Date().toISOString() })),
      findNearbyDuck: async () => {
        if (!stateRef.current.user?.cloud) return null;
        try {
          return await findPressedDuck();
        } catch {
          return null;
        }
      },
      pairNearbyDuck: async (deviceId) => {
        try {
          const device = await claimPressedDuck(deviceId);
          update((s) => ({ ...s, device, duck: { ...s.duck, connection: 'paired' } }), { duck: true });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errMsg(e) };
        }
      },
      deleteAccount: async () => {
        if (stateRef.current.user?.cloud) {
          try {
            await deleteAccount();
          } catch (e) {
            return { ok: false, error: errMsg(e) };
          }
        }
        if (supabase) await supabase.auth.signOut().catch(() => {});
        setState(await resetState());
        return { ok: true };
      },
      linkDuck: async (deviceId, code) => {
        if (!stateRef.current.user?.cloud) return { ok: false, error: 'Sign in to your bubble account to link a duck.' };
        try {
          const device = await claimDuck(deviceId, code);
          update((s) => ({ ...s, device, duck: { ...s.duck, connection: 'paired' } }), { duck: true });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errMsg(e) };
        }
      },
      unlinkDuck: async () => {
        const d = stateRef.current.device;
        if (d) await unpairDuck(d.id).catch(() => {});
        update((s) => ({ ...s, device: null, duck: { ...s.duck, connection: 'unpaired' } }), { duck: true });
      },
      loadDemoHistory: async () => {
        const u = stateRef.current.user;
        if (!u?.cloud) return { ok: false, error: 'Sign in to your bubble account first.' };
        try {
          await seedDemoHistory();
          const remote = await pullAll(u.id);
          update((s) => ({ ...s, sessions: remote.sessions, signals: mergeSignals(s.signals ?? [], remote.signals), healthHistory: remote.healthHistory }), { health: true });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errMsg(e) };
        }
      },
      logSession: (sess) => {
        const id = uid('session');
        update((s) => ({ ...s, sessions: [...s.sessions, { ...sess, id }] }), { sessionId: id });
      },
      setAccessories: (items) => setDuck((d) => ({ ...d, accessories: items })),
      buyItem: (id, price) => {
        const d = stateRef.current.duck;
        if (d.coins < price || d.owned.includes(id)) return false;
        const item = SHOP.find((x) => x.id === id);
        const event: CoinEvent = { id: uid('coin'), label: item?.name ?? id, amount: -price, at: new Date().toISOString() };
        setDuck((x) => ({ ...x, coins: x.coins - price, owned: [...x.owned, id], coinEvents: price > 0 ? [event, ...(x.coinEvents ?? [])].slice(0, 30) : x.coinEvents }));
        return true;
      },
      wearItem: (category, id) => setDuck((d) => ({ ...d, wearing: { ...d.wearing, [category]: id } })),
      setDuckName: (name) => setDuck((d) => ({ ...d, name })),
      setSleep: ({ track, goalMinutes }) =>
        setSettings({
          ...(track !== undefined ? { sleepTracking: track } : {}),
          ...(goalMinutes !== undefined ? { sleepGoalMinutes: goalMinutes } : {}),
        }),
      setComputerCategory: (name, category) => {
        const next = { ...(stateRef.current.settings.computerOverrides ?? {}) };
        if (category) next[name] = category;
        else delete next[name];
        setSettings({ computerOverrides: next });
      },
      setNotificationPref: (key, on) => setSettings({ notificationPrefs: { ...(stateRef.current.settings.notificationPrefs ?? {}), [key]: on } }),
      syncNow: () => flush(true),
      resetAll: async () => {
        if (supabase) await supabase.auth.signOut().catch(() => {});
        setState(await resetState());
      },
    }),
    [update, setSettings, setDuck, flush],
  );

  // ---- physical duck: realtime signals + device status ----
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const gateSyncRef = useRef<() => Promise<void>>(async () => {});
  const userId = state.user?.cloud ? state.user.id : null;
  const healthSavedFor = useRef<string | null>(null);

  /** A signal arrived from Supabase (realtime or refresh). The duck's button starts/ends a focus session. */
  const receiveSignals = useCallback(
    (incoming: DuckSignal[], live: boolean) => {
      const known = new Set((stateRef.current.signals ?? []).map((x) => x.id));
      const fresh = incoming.filter((x) => !known.has(x.id) && x.type !== 'heartbeat');
      if (!fresh.length) return;
      update((s) => ({ ...s, signals: mergeSignals(s.signals ?? [], fresh) }), { health: true });
      // The duck's button turns focus on/off in Supabase (duck-signal → focus_gate); pick that up right away.
      const press = live && fresh.find((x) => x.type === 'button' && Date.now() - new Date(x.at).getTime() < 2 * 60_000);
      if (press) void gateSyncRef.current();
    },
    [update],
  );
  const receiveDevice = useCallback(
    (device: DuckDevice | null) => update((s) => ({ ...s, device, duck: device ? { ...s.duck, connection: 'paired' } : s.duck })),
    [update],
  );

  useEffect(() => {
    if (!ready || !userId) return;
    const stop = listenToDuck(userId, (sig) => receiveSignals([sig], true), receiveDevice);
    return stop;
  }, [ready, userId, receiveSignals, receiveDevice]);

  // On open and every minute: catch up on anything the duck sent while the app was closed, and save today's score.
  useEffect(() => {
    if (!ready || !userId) return;
    const sigs = stateRef.current.signals ?? [];
    const since = sigs.length ? new Date(new Date(sigs[sigs.length - 1].at).getTime() - 3_600_000).toISOString() : new Date(Date.now() - SIGNAL_KEEP_MS).toISOString();
    pullDuck(userId, since)
      .then(({ signals, device }) => {
        receiveSignals(signals, false);
        if (device && JSON.stringify(device) !== JSON.stringify(stateRef.current.device)) receiveDevice(device);
      })
      .catch(() => {});
    // Mac tracker minutes (productive / distracting computer time) for the Focus score.
    pullComputerUsage(userId)
      .then((rows) => {
        if (JSON.stringify(rows) !== JSON.stringify(stateRef.current.computerUsage ?? [])) {
          update((s) => ({ ...s, computerUsage: rows }), { health: true });
        }
      })
      .catch(() => {});
    // Once per day per app open, save the score (this also finalizes yesterday's row).
    const today = dayKey(new Date());
    if (healthSavedFor.current !== today) {
      healthSavedFor.current = today;
      update((s) => s, { health: true });
    }
  }, [ready, userId, tick, receiveSignals, receiveDevice, update]);

  // ---- phone: contacts names, calendar-planned blocks, time blocking, reminders ----
  const [reminderTick, setReminderTick] = useState(0);
  useEffect(() => rememberContacts(state.phoneContacts), [state.phoneContacts]);
  useEffect(() => setUpNotifications(), []);

  // Plan today's focus blocks from free calendar time (on open, every 30 min, and when the calendar choice changes).
  const calKey = `${state.settings.useCalendar}|${state.settings.calendarIds.join(',')}|${Math.floor(tick / 30)}`;
  useEffect(() => {
    if (!ready) return;
    const { useCalendar, calendarIds } = stateRef.current.settings;
    if (!useCalendar || calendarIds.length === 0) {
      if (stateRef.current.calendarBlocks) update((s) => ({ ...s, calendarBlocks: undefined }));
      return;
    }
    const day = new Date();
    const from = new Date(day);
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    busyTimes(calendarIds, from, to).then((busy) => {
      if (!busy) return; // no access (or web): keep the hand-made blocks only
      const blocks = planFocusBlocks(day, busy);
      const next = { day: dayKey(day), blocks };
      if (JSON.stringify(next) !== JSON.stringify(stateRef.current.calendarBlocks)) update((s) => ({ ...s, calendarBlocks: next }));
    });
  }, [ready, calKey, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const todayKey = dayKey(new Date());
  const calendarBlocks = state.settings.useCalendar && state.calendarBlocks?.day === todayKey ? state.calendarBlocks.blocks : [];
  const todaysBlocks = useMemo(() => {
    const dow = new Date().getDay() as DayOfWeek;
    return [...state.settings.focusBlocks.filter((b) => b.days.includes(dow)), ...calendarBlocks].sort((a, b) => a.startMinute - b.startMinute);
  }, [state.settings.focusBlocks, calendarBlocks, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Time blocking: a focus block starts a session on its own and ends it when the block is over.
  useEffect(() => {
    if (!ready) return;
    const s = stateRef.current;
    const block = s.settings.blockingEnabled ? currentBlock([...s.settings.focusBlocks, ...calendarBlocks]) : undefined;
    const active = s.activeSession;
    if (active?.blockId && (!block || block.id !== active.blockId)) {
      const coins = actionsRef.current.endSession();
      update((x) => ({ ...x, skippedBlock: undefined }));
      void notifyNow('Focus block done', coins > 0 ? `Nice work! +${coins} coins for ${s.duck.name}.` : `${s.duck.name} is proud of you.`);
      return;
    }
    if (block && !active && s.skippedBlock !== `${dayKey(new Date())}:${block.id}`) {
      const now = new Date();
      const minute = now.getHours() * 60 + now.getMinutes();
      const left = ((block.endMinute - minute + 1440) % 1440) || 1440;
      actionsRef.current.startSession(left, block.id);
    }
  }, [ready, tick, calendarBlocks, state.settings.focusBlocks, state.settings.blockingEnabled, update]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reminders before blocked hours (Settings · Notifications · "Before blocked hours").
  const remindersOn = (state.settings.notificationPrefs?.beforeBlockedHours ?? true) && state.settings.blockingEnabled;
  const reminderKey = JSON.stringify([remindersOn, state.settings.focusBlocks, calendarBlocks, state.duck.name, reminderTick]);
  useEffect(() => {
    if (!ready) return;
    void scheduleBlockReminders({
      duckName: stateRef.current.duck.name,
      blocks: remindersOn ? stateRef.current.settings.focusBlocks : [],
      todayBlocks: remindersOn ? calendarBlocks : [],
      todayDate: new Date(),
    });
  }, [ready, reminderKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- app blocking: focus_gate (iPhone Shortcut + Mac tracker read it; the duck's button can change it) ----
  const [gateReady, setGateReady] = useState(false);
  const duckChangeSeen = useRef<string | null>(null);
  gateSyncRef.current = async () => {
    if (!userId) return;
    try {
      const g = await loadGate(userId);
      if (stateRef.current.gateToken !== g.token) update((s) => ({ ...s, gateToken: g.token }));
      // The duck's button changed focus (maybe while the app was closed): follow it.
      if (g.changedBy === 'duck' && duckChangeSeen.current !== g.updatedAt) {
        duckChangeSeen.current = g.updatedAt;
        const on = !!g.focusUntil && new Date(g.focusUntil).getTime() > Date.now();
        const local = stateRef.current.activeSession;
        if (on && !local) {
          const start = g.focusStartedAt ?? new Date().toISOString();
          const planned = Math.max(1, Math.round((new Date(g.focusUntil!).getTime() - new Date(start).getTime()) / 60_000));
          update((s) => ({ ...s, activeSession: { start, plannedMinutes: planned } }));
        } else if (!on && local) {
          actionsRef.current.endSession();
        }
      }
      setGateReady(true);
    } catch {
      // offline: try again next minute
    }
  };
  useEffect(() => {
    if (!ready || !userId) {
      setGateReady(false);
      return;
    }
    void gateSyncRef.current();
  }, [ready, userId, tick]);
  // Push the phone's focus state whenever it changes (after the first read, so a duck press is never overwritten).
  const sess = state.activeSession;
  const pausedNow = !!sess?.pausedUntil && new Date(sess.pausedUntil).getTime() > Date.now();
  const gate = {
    focusStartedAt: sess && !pausedNow ? sess.start : null,
    focusUntil: sess && !pausedNow ? new Date(new Date(sess.start).getTime() + sess.plannedMinutes * 60_000).toISOString() : null,
    blockedApps: state.settings.blockedAppIds,
    blockingEnabled: state.settings.blockingEnabled,
    openUrl: Linking.createURL('home/blocked-app'),
  };
  const gateKey = JSON.stringify(gate);
  const gatePushed = useRef<string | null>(null);
  useEffect(() => {
    if (!gateReady || !userId || gatePushed.current === gateKey) return;
    gatePushed.current = gateKey;
    saveGate(userId, JSON.parse(gateKey)).catch(() => {
      gatePushed.current = null; // retry on the next change or minute
    });
  }, [gateReady, userId, gateKey, tick]);

  // ---- health, computed from real sessions + signals ----
  // HE #48: sleep and breaks are optional. With rest tracking off, dock signals are ignored and
  // Rest falls back to the no-duck formula.
  const restTracking = state.settings.notificationPrefs?.restTracking ?? true;
  const signals = useMemo(
    () => (state.signals ?? []).filter((s) => restTracking || (s.type !== 'phone_docked' && s.type !== 'phone_undocked')),
    [state.signals, restTracking],
  );
  const overrides = state.settings.computerOverrides;
  // HE #46: the user's own choices win over the tracker's built-in productive/distracting lists.
  const computer = useMemo(
    () => (state.computerUsage ?? []).map((r) => {
      const o = overrides?.[r.site || r.app];
      return o && r.category !== 'idle' ? { ...r, category: o } : r;
    }),
    [state.computerUsage, overrides],
  );
  const { sleepTracking, sleepGoalMinutes } = state.settings;
  const restOpts = useMemo(() => restOptions({ sleepTracking, sleepGoalMinutes }), [sleepTracking, sleepGoalMinutes]);
  const shownState = useMemo(() => (state.computerUsage ? { ...state, computerUsage: computer } : state), [state, computer]);
  const realSessions = state.sessions;
  const today = useMemo(() => computeHealthDay(realSessions, signals, new Date(), new Date(), computer, restOpts), [realSessions, signals, computer, restOpts, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return computeHealthDay(realSessions, signals, d, new Date(), computer, restOpts);
  }, [realSessions, signals, computer, restOpts, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const history = useCallback(
    (days: number): HealthDay[] => {
      const saved = new Map((state.healthHistory ?? []).map((h) => [h.day, h]));
      const out: HealthDay[] = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const k = dayKey(d);
        const local = i === 0 ? today : computeHealthDay(realSessions, signals, d, new Date(), computer, restOpts);
        // Use the phone's own data when it has any for that day; otherwise the score saved in Supabase.
        const hasLocal = realSessions.some((x) => dayKey(new Date(x.start)) === k) || signals.some((x) => dayKey(new Date(x.at)) === k) || computer.some((x) => x.day === k);
        out.push(!hasLocal && saved.has(k) ? saved.get(k)! : local);
      }
      return out;
    },
    [state.healthHistory, realSessions, signals, computer, restOpts, today],
  );
  const health: DuckHealth = today;
  const healthYesterday: DuckHealth = yesterday;
  const activeBlock = state.settings.blockingEnabled ? currentBlock([...state.settings.focusBlocks, ...calendarBlocks]) : undefined;

  return (
    <BubbleContext.Provider
      value={{ ready, state: shownState, health, healthYesterday, today, yesterday, history, activeBlock, todaysBlocks, nextBlock: nextBlockToday(state.settings, new Date(), calendarBlocks), cloud: cloudEnabled, syncing, actions }}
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
