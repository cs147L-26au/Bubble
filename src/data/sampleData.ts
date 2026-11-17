// Hard-coded data (documented as such in the README and A8 slides).
// iOS doesn't let a prototype read the real app list, contacts or screen time,
// so these realistic examples stand in.

import { AppInfo, Contact, FocusSession } from './types';

export const APPS: AppInfo[] = [
  { id: 'instagram', name: 'Instagram', category: 'social' },
  { id: 'tiktok', name: 'TikTok', category: 'social' },
  { id: 'youtube', name: 'YouTube', category: 'entertainment' },
  { id: 'netflix', name: 'Netflix', category: 'entertainment' },
  { id: 'x', name: 'X', category: 'social' },
  { id: 'messages', name: 'Messages', category: 'communication' },
  { id: 'phone', name: 'Phone', category: 'communication' },
  { id: 'gmail', name: 'Gmail', category: 'communication' },
  { id: 'outlook', name: 'Outlook', category: 'communication' },
  { id: 'slack', name: 'Slack', category: 'work' },
  { id: 'canvas', name: 'Canvas', category: 'study' },
  { id: 'notion', name: 'Notion', category: 'study' },
];

export const CONTACTS: Contact[] = [
  { id: 'mom', name: 'Mom' },
  { id: 'dad', name: 'Dad' },
  { id: 'roommate', name: 'Roommate' },
  { id: 'partner', name: 'Partner' },
  { id: 'ta', name: 'CS 147 TA' },
];

/** Three weeks of believable sessions, improving over time, for the Task 3 charts. */
export function sampleSessions(now = new Date()): FocusSession[] {
  const out: FocusSession[] = [];
  const DAY = 24 * 60 * 60 * 1000;
  for (let d = 20; d >= 0; d--) {
    if (d % 7 === 6) continue; // a rest day each week
    const base = new Date(now.getTime() - d * DAY);
    base.setHours(10, 0, 0, 0);
    const planned = 90;
    const improvement = (20 - d) / 20; // later days are better
    const focused = Math.round(planned * (0.5 + 0.4 * improvement));
    out.push({
      id: `sample-${d}`,
      start: base.toISOString(),
      end: new Date(base.getTime() + planned * 60000).toISOString(),
      plannedMinutes: planned,
      focusedMinutes: focused,
      distractedMinutes: planned - focused,
    });
  }
  return out;
}
