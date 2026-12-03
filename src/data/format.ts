import { DayOfWeek, DuckMood } from './types';

export const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** 540 -> "9:00 AM" */
export function formatMinute(m: number): string {
  const h24 = Math.floor(m / 60) % 24;
  const min = m % 60;
  const ampm = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${ampm}`;
}

/** [1,2,3,4,5] -> "Mon–Fri", [0,6] -> "Sun, Sat" */
export function formatDays(days: DayOfWeek[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  const isRun = sorted.length > 2 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (isRun) return `${DAY_NAME[sorted[0]]}–${DAY_NAME[sorted[sorted.length - 1]]}`;
  return sorted.map((d) => DAY_NAME[d]).join(', ');
}

/** 130 -> "2h 10m" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const MOOD_WORD: Record<DuckMood, string> = {
  healthy: 'healthy',
  okay: 'okay',
  sick: 'a little sick',
};
