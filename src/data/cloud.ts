// Everything that talks to the Supabase database: reading a user's data after log-in,
// and pushing local changes up. The store writes locally first (instant UI, works offline),
// marks what changed, and calls pushChanges(); anything that fails stays marked and is
// retried on the next change, every minute, and when the app comes back to the foreground.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { computeHealthDay, restOptions } from './duckHealth';
import { supabase } from './supabase';
import { BubbleState, ComputerUsage, DuckDevice, DuckSignal, DuckState, FocusSession, FocusSettings, HealthDay, SyncState } from './types';

const isSample = (s: FocusSession) => s.id.startsWith('sample-');
const SIGNAL_DAYS = 30;
const HISTORY_DAYS = 120;

interface SignalRow {
  id: number;
  client_id: string | null;
  source: 'duck' | 'phone';
  type: DuckSignal['type'];
  value: Record<string, unknown> | null;
  occurred_at: string;
}
interface DeviceRow {
  id: string;
  name: string;
  battery: number | null;
  firmware: string | null;
  last_seen_at: string | null;
}
interface HealthRow {
  day: string;
  score: number;
  focus: number;
  rest: number;
  streak_days: number;
  mood: HealthDay['mood'];
  focused_minutes: number;
  longest_stretch_minutes: number;
  blocked_opens: number;
  sleep_minutes: number | null;
  breaks: number | null;
  late_phone_minutes: number | null;
  productive_minutes?: number | null;
  distracting_minutes?: number | null;
  idle_minutes?: number | null;
}

export const signalFromRow = (r: SignalRow): DuckSignal => ({
  id: r.client_id ?? `srv-${r.id}`,
  type: r.type,
  source: r.source,
  at: r.occurred_at,
  value: r.value ?? undefined,
});
export const deviceFromRow = (r: DeviceRow): DuckDevice => ({ id: r.id, name: r.name, battery: r.battery, firmware: r.firmware, lastSeenAt: r.last_seen_at });
const healthFromRow = (r: HealthRow): HealthDay => ({
  day: r.day,
  score: r.score,
  focus: r.focus,
  rest: r.rest,
  streakDays: r.streak_days,
  mood: r.mood,
  focusedMinutes: r.focused_minutes,
  longestStretchMinutes: r.longest_stretch_minutes,
  blockedOpens: r.blocked_opens,
  sleepMinutes: r.sleep_minutes,
  breaks: r.breaks,
  latePhoneMinutes: r.late_phone_minutes,
  productiveMinutes: r.productive_minutes ?? null,
  distractingMinutes: r.distracting_minutes ?? null,
  idleMinutes: r.idle_minutes ?? null,
});
const healthToRow = (userId: string, h: HealthDay) => ({
  user_id: userId,
  day: h.day,
  score: h.score,
  focus: h.focus,
  rest: h.rest,
  streak_days: h.streakDays,
  mood: h.mood,
  focused_minutes: h.focusedMinutes,
  longest_stretch_minutes: h.longestStretchMinutes,
  blocked_opens: h.blockedOpens,
  sleep_minutes: h.sleepMinutes,
  breaks: h.breaks,
  late_phone_minutes: h.latePhoneMinutes,
  productive_minutes: h.productiveMinutes,
  distracting_minutes: h.distractingMinutes,
  idle_minutes: h.idleMinutes,
  updated_at: new Date().toISOString(),
});

interface SessionRow {
  id: string;
  start_at: string;
  end_at: string;
  planned_minutes: number;
  focused_minutes: number;
  distracted_minutes: number;
}

export interface RemoteData {
  name?: string;
  onboarded: boolean;
  settings?: FocusSettings;
  duck?: Partial<DuckState>;
  sessions: FocusSession[];
  signals: DuckSignal[];
  healthHistory: HealthDay[];
  device: DuckDevice | null;
}

/** Read everything for the signed-in user. */
export async function pullAll(userId: string): Promise<RemoteData> {
  if (!supabase) throw new Error('Supabase is not configured');
  const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const [profile, settings, duck, sessions, signals, health, device] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('settings').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('ducks').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('sessions').select('*').eq('user_id', userId).order('start_at', { ascending: true }),
    supabase.from('duck_signals').select('id, client_id, source, type, value, occurred_at').eq('user_id', userId).neq('type', 'heartbeat')
      .gte('occurred_at', since(SIGNAL_DAYS)).order('occurred_at', { ascending: true }).limit(5000),
    supabase.from('health_days').select('*').eq('user_id', userId).gte('day', since(HISTORY_DAYS).slice(0, 10)).order('day', { ascending: true }),
    supabase.from('duck_devices').select('id, name, battery, firmware, last_seen_at').eq('user_id', userId).order('paired_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  for (const r of [profile, settings, duck, sessions, signals, health, device]) if (r.error) throw r.error;

  return {
    name: profile.data?.name ?? undefined,
    onboarded: !!profile.data?.onboarded,
    settings: settings.data
      ? {
          blockedAppIds: settings.data.blocked_app_ids ?? [],
          allowedAppIds: settings.data.allowed_app_ids ?? [],
          allowedContactIds: settings.data.allowed_contact_ids ?? [],
          focusBlocks: settings.data.focus_blocks ?? [],
          useCalendar: !!settings.data.use_calendar,
          blockingEnabled: settings.data.blocking_enabled ?? true,
          calendarIds: settings.data.calendar_ids ?? [],
        }
      : undefined,
    duck: duck.data
      ? { connection: duck.data.connection, coins: duck.data.coins, owned: duck.data.owned ?? [], wearing: duck.data.wearing ?? {} }
      : undefined,
    sessions: ((sessions.data ?? []) as SessionRow[]).map((r) => ({
      id: r.id,
      start: r.start_at,
      end: r.end_at,
      plannedMinutes: r.planned_minutes,
      focusedMinutes: r.focused_minutes,
      distractedMinutes: r.distracted_minutes,
    })),
    signals: ((signals.data ?? []) as SignalRow[]).map(signalFromRow),
    healthHistory: ((health.data ?? []) as HealthRow[]).map(healthFromRow),
    device: device.data ? deviceFromRow(device.data as DeviceRow) : null,
  };
}

/** Push whatever is marked dirty. Returns the new sync state (errors are caught, never thrown). */
export async function pushChanges(state: BubbleState): Promise<SyncState> {
  const sync = state.sync;
  if (!supabase || !state.user?.cloud) return sync;
  const uid = state.user.id;
  const now = new Date().toISOString();
  try {
    if (sync.dirty.profile) {
      const { error } = await supabase.from('profiles').upsert({ id: uid, name: state.user.name, email: state.user.email, onboarded: state.onboardingComplete, updated_at: now });
      if (error) throw error;
    }
    if (sync.dirty.settings) {
      const s = state.settings;
      const { error } = await supabase.from('settings').upsert({
        user_id: uid,
        blocked_app_ids: s.blockedAppIds,
        allowed_app_ids: s.allowedAppIds,
        allowed_contact_ids: s.allowedContactIds,
        focus_blocks: s.focusBlocks,
        use_calendar: s.useCalendar,
        blocking_enabled: s.blockingEnabled,
        calendar_ids: s.calendarIds,
        updated_at: now,
      });
      if (error) throw error;
    }
    if (sync.dirty.duck) {
      const d = state.duck;
      const { error } = await supabase.from('ducks').upsert({ user_id: uid, connection: d.connection, coins: d.coins, owned: d.owned, wearing: d.wearing, updated_at: now });
      if (error) throw error;
    }
    const pending = state.sessions.filter((s) => sync.unsyncedSessionIds.includes(s.id) && !isSample(s));
    if (pending.length) {
      const { error } = await supabase.from('sessions').upsert(
        pending.map((s) => ({
          id: s.id,
          user_id: uid,
          start_at: s.start,
          end_at: s.end,
          planned_minutes: s.plannedMinutes,
          focused_minutes: s.focusedMinutes,
          distracted_minutes: s.distractedMinutes,
        })),
      );
      if (error) throw error;
    }
    const pendingSignals = (state.signals ?? []).filter((x) => (sync.unsyncedSignalIds ?? []).includes(x.id));
    if (pendingSignals.length) {
      const { error } = await supabase.from('duck_signals').upsert(
        pendingSignals.map((x) => ({ client_id: x.id, user_id: uid, source: 'phone', type: x.type, value: x.value ?? {}, occurred_at: x.at })),
        { onConflict: 'client_id', ignoreDuplicates: true },
      );
      if (error) throw error;
    }
    if (sync.dirty.health) {
      // Today's score so far, and yesterday's final one (in case the app was closed before midnight).
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);
      yesterday.setHours(23, 59, 0, 0);
      const real = state.sessions.filter((x) => !isSample(x));
      const rows = [yesterday, today].map((d) => healthToRow(uid, computeHealthDay(real, state.signals ?? [], d, today, state.computerUsage ?? [], restOptions(state.settings))));
      const { error } = await supabase.from('health_days').upsert(rows, { onConflict: 'user_id,day' });
      if (error) throw error;
    }
    return { dirty: { profile: false, settings: false, duck: false, health: false }, unsyncedSessionIds: [], unsyncedSignalIds: [], lastSyncedAt: now, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
    return { ...sync, error: message };
  }
}

/* ---------- physical duck ---------- */

/** Catch up on duck signals since `sinceIso` and the paired device's status (battery, last seen). */
export async function pullDuck(userId: string, sinceIso: string): Promise<{ signals: DuckSignal[]; device: DuckDevice | null }> {
  if (!supabase) return { signals: [], device: null };
  const [signals, device] = await Promise.all([
    supabase.from('duck_signals').select('id, client_id, source, type, value, occurred_at').eq('user_id', userId).neq('type', 'heartbeat')
      .gte('occurred_at', sinceIso).order('occurred_at', { ascending: true }).limit(2000),
    supabase.from('duck_devices').select('id, name, battery, firmware, last_seen_at').eq('user_id', userId).order('paired_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (signals.error) throw signals.error;
  if (device.error) throw device.error;
  return { signals: ((signals.data ?? []) as SignalRow[]).map(signalFromRow), device: device.data ? deviceFromRow(device.data as DeviceRow) : null };
}

/* ---------- app blocking (focus_gate, One Sec style) ---------- */

/** Focus state the iPhone Shortcut and the Mac tracker read. The duck's button can change it too (changedBy 'duck'). */
export interface FocusGate {
  token: string;
  focusStartedAt: string | null;
  focusUntil: string | null;
  changedBy: 'app' | 'duck';
  updatedAt: string;
}
const GATE_COLS = 'token, focus_started_at, focus_until, changed_by, updated_at';
interface GateRow { token: string; focus_started_at: string | null; focus_until: string | null; changed_by: 'app' | 'duck'; updated_at: string }
const gateFromRow = (r: GateRow): FocusGate => ({ token: r.token, focusStartedAt: r.focus_started_at, focusUntil: r.focus_until, changedBy: r.changed_by, updatedAt: r.updated_at });

/** Read this user's focus gate, creating it (with a fresh private token) the first time. */
export async function loadGate(userId: string): Promise<FocusGate> {
  if (!supabase) throw new Error('Supabase is not configured');
  const got = await supabase.from('focus_gate').select(GATE_COLS).eq('user_id', userId).maybeSingle();
  if (got.error) throw got.error;
  if (got.data) return gateFromRow(got.data as GateRow);
  const made = await supabase.from('focus_gate').upsert({ user_id: userId }, { onConflict: 'user_id' }).select(GATE_COLS).single();
  if (made.error) throw made.error;
  return gateFromRow(made.data as GateRow);
}

/** Save what the phone knows: focusing until when, which apps are blocked, where the block screen is. */
export async function saveGate(
  userId: string,
  g: { focusStartedAt: string | null; focusUntil: string | null; blockedApps: string[]; blockingEnabled: boolean; openUrl: string },
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('focus_gate')
    .update({
      focus_started_at: g.focusStartedAt,
      focus_until: g.focusUntil,
      blocked_apps: g.blockedApps,
      blocking_enabled: g.blockingEnabled,
      open_url: g.openUrl,
      changed_by: 'app',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  if (error) throw error;
}

/** "Open anyway for 5 min": the Shortcut lets every app through until then. */
export async function unlockGate(userId: string, minutes: number): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('focus_gate')
    .update({ unlocked_until: new Date(Date.now() + minutes * 60_000).toISOString() })
    .eq('user_id', userId);
  if (error) throw error;
}

/** Minutes per app/website from the Mac tracker (scripts/mac-tracker.mjs) for the last `days` days. */
export async function pullComputerUsage(userId: string, days = 14): Promise<ComputerUsage[]> {
  if (!supabase) return [];
  const d = new Date(Date.now() - days * 86_400_000);
  const since = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const { data, error } = await supabase
    .from('computer_usage')
    .select('day, app, site, category, minutes')
    .eq('user_id', userId)
    .gte('day', since)
    .order('day', { ascending: true })
    .limit(3000);
  if (error) throw error;
  return (data ?? []) as ComputerUsage[];
}

/** Pair a physical duck to the signed-in account. `code` is printed on the duck. */
export async function claimDuck(deviceId: string, code: string): Promise<DuckDevice> {
  if (!supabase) throw new Error('Pairing a physical duck needs the Supabase keys in .env.');
  const { data, error } = await supabase.rpc('claim_duck', { p_device_id: deviceId, p_code: code });
  if (error) throw new Error(error.message);
  return deviceFromRow(data as DeviceRow);
}

export async function unpairDuck(deviceId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('unpair_duck', { p_device_id: deviceId });
  if (error) throw new Error(error.message);
}

/** Fill this account with 3 weeks of sample sessions and duck signals (for demos). Returns the number of days. */
export async function seedDemoHistory(): Promise<number> {
  if (!supabase) throw new Error('Demo history needs the Supabase keys in .env.');
  const { data, error } = await supabase.rpc('seed_demo_history');
  if (error) throw new Error(error.message);
  return data as number;
}

/**
 * Listen for the duck in realtime: new signals (dock, button, squeeze…) and device updates (battery, last seen).
 * Returns a function that stops listening.
 */
export function listenToDuck(
  userId: string,
  onSignal: (s: DuckSignal) => void,
  onDevice: (d: DuckDevice | null) => void,
): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const channel: RealtimeChannel = client
    .channel(`duck-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'duck_signals', filter: `user_id=eq.${userId}` }, (p) => {
      const row = p.new as SignalRow;
      if (row.type !== 'heartbeat') onSignal(signalFromRow(row));
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'duck_devices', filter: `user_id=eq.${userId}` }, (p) => {
      onDevice(p.eventType === 'DELETE' ? null : deviceFromRow(p.new as DeviceRow));
    })
    .subscribe();
  return () => {
    client.removeChannel(channel);
  };
}

/** A duck whose button was pressed in the last 2 minutes and isn't paired yet ("Looking for your duck…"). */
export async function findPressedDuck(): Promise<{ id: string; name: string } | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('find_pressed_duck');
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as { id: string; name: string } | undefined;
  return row ?? null;
}

/** Pair the duck that was just found. */
export async function claimPressedDuck(deviceId: string): Promise<DuckDevice> {
  if (!supabase) throw new Error('Pairing needs the Supabase connection.');
  const { data, error } = await supabase.rpc('claim_pressed_duck', { p_device_id: deviceId });
  if (error) throw new Error(error.message);
  return deviceFromRow(data as DeviceRow);
}

/** Permanently delete the signed-in account and everything in it (delete-account Edge Function). */
export async function deleteAccount(): Promise<void> {
  if (!supabase) throw new Error('Deleting an account needs the Supabase connection.');
  const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw new Error(error.message);
  if (data && (data as { ok?: boolean }).ok === false) throw new Error((data as { error?: string }).error ?? 'Could not delete the account.');
}
