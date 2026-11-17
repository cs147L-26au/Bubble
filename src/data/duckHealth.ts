// How the duck's health is calculated from focus sessions.
// Design value: positive motivation. Recent days count most, so one bad session
// fades quickly and the duck recovers when you get back on track.

import { DuckHealth, DuckMood, FocusSession } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Share of planned time actually spent focused, 0–1. */
function sessionQuality(s: FocusSession): number {
  if (s.plannedMinutes <= 0) return 0;
  return Math.min(1, s.focusedMinutes / s.plannedMinutes);
}

/** Days in a row (ending today or yesterday) with at least one session of quality >= 0.6. */
export function streakDays(sessions: FocusSession[], now = new Date()): number {
  const goodDays = new Set(
    sessions.filter((s) => sessionQuality(s) >= 0.6).map((s) => dayKey(new Date(s.start))),
  );
  let streak = 0;
  let cursor = new Date(now);
  if (!goodDays.has(dayKey(cursor))) cursor = new Date(cursor.getTime() - DAY_MS); // today not done yet
  while (goodDays.has(dayKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  return streak;
}

export function moodFor(score: number): DuckMood {
  if (score >= 70) return 'healthy';
  if (score >= 40) return 'okay';
  return 'sick';
}

export function computeDuckHealth(sessions: FocusSession[], now = new Date()): DuckHealth {
  const cutoff = now.getTime() - WINDOW_DAYS * DAY_MS;
  const recent = sessions.filter((s) => new Date(s.start).getTime() >= cutoff);

  // Focus: quality of recent sessions, newer sessions weighted more (half-life ~2 days).
  let weighted = 0;
  let weights = 0;
  for (const s of recent) {
    const ageDays = (now.getTime() - new Date(s.start).getTime()) / DAY_MS;
    const w = Math.pow(0.5, ageDays / 2);
    weighted += sessionQuality(s) * w;
    weights += w;
  }
  const focus = weights > 0 ? Math.round((weighted / weights) * 100) : 50; // neutral start

  // Rest: reward breaks. Penalize days with more than 6 focused hours.
  const minutesByDay = new Map<string, number>();
  for (const s of recent) {
    const k = dayKey(new Date(s.start));
    minutesByDay.set(k, (minutesByDay.get(k) ?? 0) + s.focusedMinutes);
  }
  const overworkedDays = [...minutesByDay.values()].filter((m) => m > 360).length;
  const rest = Math.max(0, 100 - overworkedDays * 20);

  const streak = streakDays(sessions, now);
  const streakBonus = Math.min(10, streak * 2);

  const score = Math.max(0, Math.min(100, Math.round(focus * 0.7 + rest * 0.3 + streakBonus)));
  return { score, focus, rest, streakDays: streak, mood: moodFor(score) };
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
    const k = dayKey(new Date(now.getTime() - i * DAY_MS));
    out.push({ date: k, minutes: totals.get(k) ?? 0 });
  }
  return out;
}
