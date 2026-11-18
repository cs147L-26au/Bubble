// Everything that talks to the Supabase database: reading a user's data after log-in,
// and pushing local changes up. The store writes locally first (instant UI, works offline),
// marks what changed, and calls pushChanges(); anything that fails stays marked and is
// retried on the next change, every minute, and when the app comes back to the foreground.
import { supabase } from './supabase';
import { BubbleState, DuckState, FocusSession, FocusSettings, SyncState } from './types';

const isSample = (s: FocusSession) => s.id.startsWith('sample-');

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
}

/** Read everything for the signed-in user. */
export async function pullAll(userId: string): Promise<RemoteData> {
  if (!supabase) throw new Error('Supabase is not configured');
  const [profile, settings, duck, sessions] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('settings').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('ducks').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('sessions').select('*').eq('user_id', userId).order('start_at', { ascending: true }),
  ]);
  for (const r of [profile, settings, duck, sessions]) if (r.error) throw r.error;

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
    return { dirty: { profile: false, settings: false, duck: false }, unsyncedSessionIds: [], lastSyncedAt: now, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
    return { ...sync, error: message };
  }
}
