// How the duck's health is calculated from focus sessions and what the physical duck reports.
// Design value: positive motivation. Recent days count most, so one bad session
// fades quickly and the duck recovers when you get back on track.
//
// Inputs (all real data, synced with Supabase):
//   sessions  focus sessions (Supabase `sessions`)
//   signals   duck + phone events (Supabase `duck_signals`): phone_docked / phone_undocked give sleep and
//             screen breaks, blocked_app_open counts distractions
//   computer  minutes per app/website from the Mac tracker (Supabase `computer_usage`): productive vs.
//             distracting computer time feeds the Focus score
// Without duck data, rest falls back to "no overworked days", as before.

import { ComputerUsage, DayMetrics, DuckHealth, DuckMood, DuckSignal, FocusSession, FocusSettings, HealthDay } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;
export const SLEEP_GOAL_MIN = 7.5 * 60;
export const BREAK_GOAL = 4;
/** Sleep targets offered on the Rest screen (HE #48). */
export const SLEEP_GOAL_OPTIONS = [6 * 60, 7 * 60, 7.5 * 60, 8 * 60, 9 * 60];

/** HE #48: does sleep count toward Rest, and against what target. Sleep is off unless the user turns it on. */
export interface RestOptions {
  sleep: boolean;
  sleepGoalMinutes: number;
}
export const DEFAULT_REST: RestOptions = { sleep: false, sleepGoalMinutes: SLEEP_GOAL_MIN };
export const restOptions = (s: Pick<FocusSettings, 'sleepTracking' | 'sleepGoalMinutes'>): RestOptions => ({
  sleep: s.sleepTracking ?? false,
  sleepGoalMinutes: s.sleepGoalMinutes ?? SLEEP_GOAL_MIN,
});
const MIN_BREAK_MIN = 10;
const MIN_SLEEP_MIN = 120;

/** Local calendar day, "2026-11-20" (not UTC, so evening sessions count for the right day). */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Share of planned time actually spent focused, 0–1. */
function sessionQuality(s: FocusSession): number {
  if (s.plannedMinutes <= 0) return 0;
  return Math.min(1, s.focusedMinutes / s.plannedMinutes);
}

/** Days that count toward a streak: at least one session of quality >= 0.6. */
export function goodDays(sessions: FocusSession[]): Set<string> {
  return new Set(sessions.filter((s) => sessionQuality(s) >= 0.6).map((s) => dayKey(new Date(s.start))));
}

/** Days in a row (ending today or yesterday) that hit the focus goal. */
export function streakDays(sessions: FocusSession[], now = new Date()): number {
  const good = goodDays(sessions);
  let streak = 0;
  let cursor = startOfDay(now);
  if (!good.has(dayKey(cursor))) cursor = addDays(cursor, -1); // today not done yet
  while (good.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of goal days ever. */
export function bestStreak(sessions: FocusSession[]): number {
  const days = [...goodDays(sessions)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of days) {
    run = prev && dayKey(addDays(new Date(`${prev}T12:00:00`), 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** Goal days so far this month, e.g. { hit: 14, of: 20 }. */
export function goalDaysThisMonth(sessions: FocusSession[], now = new Date()): { hit: number; of: number } {
  const good = goodDays(sessions);
  let hit = 0;
  for (let d = 1; d <= now.getDate(); d++) if (good.has(dayKey(new Date(now.getFullYear(), now.getMonth(), d)))) hit++;
  return { hit, of: now.getDate() };
}

/** For the last `n` days (oldest first): did that day hit the goal? */
export function goalDaysLast(sessions: FocusSession[], n: number, now = new Date()): boolean[] {
  const good = goodDays(sessions);
  return Array.from({ length: n }, (_, i) => good.has(dayKey(addDays(startOfDay(now), i - (n - 1)))));
}

/** The Figma's bands: 75+ healthy, 50+ okay ("Okay · 50" / "Healthy · 75" on Duck's health). */
export function moodFor(score: number): DuckMood {
  if (score >= 75) return 'healthy';
  if (score >= 50) return 'okay';
  return 'sick';
}

/* ---------- duck signals → sleep, breaks, late phone ---------- */

type Interval = { start: number; end: number };

/** Times the phone sat on the duck: each phone_docked until the next phone_undocked (or `until`). */
export function dockedIntervals(signals: DuckSignal[], until: number): Interval[] {
  const dockEvents = signals
    .filter((s) => s.type === 'phone_docked' || s.type === 'phone_undocked')
    .map((s) => ({ t: new Date(s.at).getTime(), docked: s.type === 'phone_docked' }))
    .sort((a, b) => a.t - b.t);
  const out: Interval[] = [];
  let open: number | null = null;
  for (const e of dockEvents) {
    if (e.t > until) break;
    if (e.docked && open === null) open = e.t;
    else if (!e.docked && open !== null) {
      out.push({ start: open, end: e.t });
      open = null;
    }
  }
  if (open !== null) out.push({ start: open, end: until });
  return out;
}

/** Productive / distracting / idle computer minutes for one local day (all null when the tracker sent nothing). */
export function computerMinutes(computer: ComputerUsage[], k: string) {
  const rows = computer.filter((r) => r.day === k);
  if (!rows.length) return { productiveMinutes: null, distractingMinutes: null, idleMinutes: null };
  const sum = (c: ComputerUsage['category']) => rows.filter((r) => r.category === c).reduce((n, r) => n + r.minutes, 0);
  return { productiveMinutes: sum('productive'), distractingMinutes: sum('distracting'), idleMinutes: sum('idle') };
}

/** Top apps/sites for one day, most minutes first (for "Today on your computer"). */
export function topComputerUses(computer: ComputerUsage[], k: string, n = 3) {
  return computer
    .filter((r) => r.day === k && r.category !== 'idle')
    .map((r) => ({ name: r.site || r.app, category: r.category, minutes: r.minutes }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, n);
}

/** Computer focus 0–100: share of active (productive + distracting) minutes spent on work. Null under 15 active minutes. */
export function computerFocus(m: Pick<DayMetrics, 'productiveMinutes' | 'distractingMinutes'>): number | null {
  const p = m.productiveMinutes ?? 0;
  const d = m.distractingMinutes ?? 0;
  return p + d >= 15 ? Math.round((p / (p + d)) * 100) : null;
}

/** Sleep, breaks, focus and distraction numbers for one local day. */
export function dayMetrics(sessions: FocusSession[], signals: DuckSignal[], day: Date, now = new Date(), computer: ComputerUsage[] = []): DayMetrics {
  const d0 = startOfDay(day).getTime();
  const d1 = d0 + DAY_MS;
  const until = Math.min(now.getTime(), d1);
  const k = dayKey(day);

  const todays = sessions.filter((s) => dayKey(new Date(s.start)) === k);
  const focusedMinutes = todays.reduce((n, s) => n + s.focusedMinutes, 0);
  const longestStretchMinutes = todays.reduce((n, s) => Math.max(n, s.focusedMinutes), 0);
  const blockedOpens = signals.filter((s) => s.type === 'blocked_app_open' && dayKey(new Date(s.at)) === k).length;
  const comp = computerMinutes(computer, k);

  // Sleep: the longest time on the duck between 6 PM the evening before and 2 PM this day.
  const nightFrom = d0 - 6 * 3600_000;
  const nightTo = Math.min(d0 + 14 * 3600_000, until);
  const hasDockData = signals.some((s) => {
    const t = new Date(s.at).getTime();
    return (s.type === 'phone_docked' || s.type === 'phone_undocked') && t >= nightFrom && t < d1;
  });
  if (!hasDockData) return { day: k, focusedMinutes, longestStretchMinutes, blockedOpens, sleepMinutes: null, breaks: null, latePhoneMinutes: null, ...comp };

  const intervals = dockedIntervals(signals, until);
  const night = intervals
    .map((i) => ({ start: Math.max(i.start, nightFrom), end: Math.min(i.end, nightTo) }))
    .filter((i) => i.end - i.start >= MIN_SLEEP_MIN * 60_000)
    .sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const sleepMinutes = night ? Math.round((night.end - night.start) / 60_000) : 0;
  // Phone use after midnight: from midnight until the phone went on the duck (if that was after midnight).
  const latePhoneMinutes = night && night.start > d0 ? Math.min(300, Math.round((night.start - d0) / 60_000)) : 0;
  // Breaks: daytime (8 AM–10 PM) stretches of 10+ minutes with the phone on the duck, not the night.
  const dayFrom = d0 + 8 * 3600_000;
  const dayTo = d0 + 22 * 3600_000;
  const breaks = intervals.filter((i) => {
    const s = Math.max(i.start, dayFrom);
    const e = Math.min(i.end, dayTo);
    const isNight = !!night && i.start < night.end && i.end > night.start;
    return !isNight && e - s >= MIN_BREAK_MIN * 60_000;
  }).length;

  return { day: k, focusedMinutes, longestStretchMinutes, blockedOpens, sleepMinutes, breaks, latePhoneMinutes, ...comp };
}

/**
 * Rest 0–100. With duck data and sleep turned on: sleep against your target (60), screen breaks (25),
 * no late phone (15). With sleep off (the default, HE #48), only breaks move it: 75 + breaks (25), so
 * nights, bedtimes and phone use after midnight never cost points. Overwork costs points either way.
 */
export function restScore(m: DayMetrics, overworkedDays: number, opts: RestOptions = DEFAULT_REST): number {
  if (m.sleepMinutes === null) return Math.max(0, 100 - overworkedDays * 20);
  const breaks = (Math.min(BREAK_GOAL, m.breaks ?? 0) / BREAK_GOAL) * 25;
  if (!opts.sleep) return Math.max(0, Math.min(100, Math.round(75 + breaks - overworkedDays * 10)));
  const sleep = Math.min(1, m.sleepMinutes / opts.sleepGoalMinutes) * 60;
  const late = Math.max(0, 15 - (m.latePhoneMinutes ?? 0) / 4);
  return Math.max(0, Math.min(100, Math.round(sleep + breaks + late - overworkedDays * 10)));
}

/** Score points lost to opening blocked apps today: 3 each, at most 15. */
export const distractionPenalty = (opens: number) => Math.min(15, opens * 3);

/** The duck's health at `now` (for a past day, pass the end of that day). */
export function computeDuckHealth(sessions: FocusSession[], now = new Date(), signals: DuckSignal[] = [], computer: ComputerUsage[] = [], rest: RestOptions = DEFAULT_REST): DuckHealth {
  return computeHealthDay(sessions, signals, now, now, computer, rest);
}

/** Health plus the day's numbers. `day` = which day; `now` = how far into it to look (defaults to its end, or now). */
export function computeHealthDay(sessions: FocusSession[], signals: DuckSignal[], day: Date, now = new Date(), computer: ComputerUsage[] = [], restOpts: RestOptions = DEFAULT_REST): HealthDay {
  const end = Math.min(now.getTime(), startOfDay(day).getTime() + DAY_MS - 1);
  const at = new Date(end);
  const cutoff = end - WINDOW_DAYS * DAY_MS;
  const recent = sessions.filter((s) => {
    const t = new Date(s.start).getTime();
    return t >= cutoff && t <= end;
  });

  // Focus: quality of recent sessions, newer sessions weighted more (half-life ~2 days).
  let weighted = 0;
  let weights = 0;
  for (const s of recent) {
    const ageDays = (end - new Date(s.start).getTime()) / DAY_MS;
    const w = Math.pow(0.5, ageDays / 2);
    weighted += sessionQuality(s) * w;
    weights += w;
  }
  const sessionFocus = weights > 0 ? Math.round((weighted / weights) * 100) : null;

  // Rest: last night's sleep and today's breaks from the duck; penalize days with more than 6 focused hours.
  const minutesByDay = new Map<string, number>();
  for (const s of recent) {
    const k = dayKey(new Date(s.start));
    minutesByDay.set(k, (minutesByDay.get(k) ?? 0) + s.focusedMinutes);
  }
  const overworkedDays = [...minutesByDay.values()].filter((m) => m > 360).length;
  const metrics = dayMetrics(sessions, signals, at, at, computer);
  // Focus blends focus sessions with today's computer time (Mac tracker); 50 is the neutral start with neither.
  const compFocus = computerFocus(metrics);
  const focus =
    sessionFocus !== null && compFocus !== null ? Math.round((sessionFocus + compFocus) / 2) : sessionFocus ?? compFocus ?? 50;
  const rest = restScore(metrics, overworkedDays, restOpts);

  const streak = streakDays(sessions, at);
  const streakBonus = Math.min(10, streak * 2);

  const score = Math.max(0, Math.min(100, Math.round(focus * 0.7 + rest * 0.3 + streakBonus - distractionPenalty(metrics.blockedOpens))));
  return { score, focus, rest, streakDays: streak, mood: moodFor(score), ...metrics };
}

/** How today's score moved since yesterday, split by cause (for "What changed today"). Parts add up to the change. */
export function scoreChanges(today: HealthDay, yesterday: HealthDay) {
  const rest = Math.round(0.3 * (today.rest - yesterday.rest));
  const streak = Math.min(10, today.streakDays * 2) - Math.min(10, yesterday.streakDays * 2);
  const distraction = -(distractionPenalty(today.blockedOpens) - distractionPenalty(yesterday.blockedOpens));
  // Focus takes the remainder, so the rows always add up to the score change shown (rounding and the 0–100 cap).
  const focus = today.score - yesterday.score - rest - streak - distraction;
  return { focus, rest, streak, distraction };
}

export type StatsRange = 'week' | 'month' | '3months';

/** Total focused minutes per day for the progress charts (Task 3). */
export function focusMinutesByDay(
  sessions: FocusSession[],
  range: StatsRange,
  now = new Date(),
): { date: string; minutes: number }[] {
  const days = range === 'week' ? 7 : range === 'month' ? 30 : 90;
  const out: { date: string; minutes: number }[] = [];
  const totals = new Map<string, number>();
  for (const s of sessions) {
    const k = dayKey(new Date(s.start));
    totals.set(k, (totals.get(k) ?? 0) + s.focusedMinutes);
  }
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(addDays(startOfDay(now), -i));
    out.push({ date: k, minutes: totals.get(k) ?? 0 });
  }
  return out;
}
