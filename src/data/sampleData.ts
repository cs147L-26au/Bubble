// Hard-coded data (documented as such in the README and A8 slides).
// iOS doesn't let a prototype read the real app list, contacts, calendars or
// screen time, so these examples (the same ones as the Figma) stand in.

import { AppInfo, Contact, FocusSession, ItemCategory } from './types';

/** Apps you can block ("What pulls you away?") and apps that can always get through. */
export const APPS: AppInfo[] = [
  { id: 'instagram', name: 'Instagram', kind: 'distracting' },
  { id: 'youtube', name: 'YouTube', kind: 'distracting' },
  { id: 'tiktok', name: 'TikTok', kind: 'distracting' },
  { id: 'x', name: 'X', kind: 'distracting' },
  { id: 'linkedin', name: 'LinkedIn', kind: 'distracting' },
  { id: 'snapchat', name: 'Snapchat', kind: 'distracting' },
  { id: 'reddit', name: 'Reddit', kind: 'distracting' },
  // "Add an app" (C1b): apps you can add besides the seven above. iOS gives a prototype no
  // way to read the phone's real app list, so these stand in, with a letter tile instead of a logo.
  { id: 'facebook', name: 'Facebook', kind: 'distracting', extra: true, letter: 'f', color: '#1877F2' },
  { id: 'pinterest', name: 'Pinterest', kind: 'distracting', extra: true, letter: 'P', color: '#E60023' },
  { id: 'discord', name: 'Discord', kind: 'distracting', extra: true, letter: 'D', color: '#5865F2' },
  { id: 'twitch', name: 'Twitch', kind: 'distracting', extra: true, letter: 'T', color: '#9146FF' },
  { id: 'netflix', name: 'Netflix', kind: 'distracting', extra: true, letter: 'N', color: '#E50914' },
  { id: 'threads', name: 'Threads', kind: 'distracting', extra: true, letter: 'T', color: '#1C1A17' },
  { id: 'bereal', name: 'BeReal', kind: 'distracting', extra: true, letter: 'B', color: '#1C1A17' },
  { id: 'phone', name: 'Phone calls', kind: 'essential', icon: 'phone' },
  { id: 'messages', name: 'Messages', kind: 'essential', icon: 'message-square' },
  { id: 'calendar', name: 'Calendar', kind: 'essential', icon: 'calendar' },
  { id: 'maps', name: 'Maps', kind: 'essential', icon: 'map-pin' },
  { id: 'mail', name: 'Mail', kind: 'essential', icon: 'mail' },
  { id: 'slack', name: 'Slack', kind: 'essential' },
  { id: 'outlook', name: 'Outlook', kind: 'essential' },
  { id: 'gmail', name: 'Gmail', kind: 'essential' },
  { id: 'canvas', name: 'Canvas', kind: 'essential' },
  { id: 'whatsapp', name: 'WhatsApp', kind: 'essential' },
];
export const BLOCKABLE = APPS.filter((a) => a.kind === 'distracting' && !a.extra);
export const EXTRA_BLOCKABLE = APPS.filter((a) => a.kind === 'distracting' && a.extra);
export const ESSENTIAL = APPS.filter((a) => a.kind === 'essential');
export const appInfo = (id: string) => APPS.find((a) => a.id === id);
export const appName = (id: string) => appInfo(id)?.name ?? id;

export const CONTACTS: Contact[] = [
  { id: 'alex', name: 'Alex Chen' },
  { id: 'dad', name: 'Dad' },
  { id: 'grandma', name: 'Grandma' },
  { id: 'john', name: 'John' },
  { id: 'jordan', name: 'Jordan Lee' },
  { id: 'mom', name: 'Mom' },
  { id: 'priya', name: 'Priya' },
  { id: 'sam', name: 'Sam Rivera' },
  { id: 'sister', name: 'Sister' },
];
// Real contacts read from the phone (device.ts) take priority over the sample names.
let phoneContacts: Contact[] = [];
export function rememberContacts(list: Contact[] | undefined) {
  phoneContacts = list ?? [];
}
export const contactName = (id: string) => phoneContacts.find((c) => c.id === id)?.name ?? CONTACTS.find((c) => c.id === id)?.name ?? id;

export const CALENDARS = [
  { id: 'personal', name: 'Personal calendar' },
  { id: 'school', name: 'School calendar' },
  { id: 'work', name: 'Work calendar' },
];

/** My Duck shop. Prices are in duck coins (the balance is the 70 in the Figma). */
export interface ShopItem {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  swatch?: string; // backgrounds
  emoji?: string;  // stand-in picture for wearables
}
export const SHOP: ShopItem[] = [
  { id: 'bg-blue', name: 'Plain Blue Background', category: 'background', price: 0, swatch: '#E6ECF9' },
  { id: 'bg-yellow', name: 'Plain Yellow Background', category: 'background', price: 0, swatch: '#FDF1C9' },
  { id: 'bg-green', name: 'Simple Green Tiles', category: 'background', price: 15, swatch: '#DCEBD3' },
  { id: 'hat-party', name: 'Pink Birthday Hat', category: 'hat', price: 0, emoji: '🥳' },
  { id: 'hat-stanford', name: 'Stanford Hat', category: 'hat', price: 10, emoji: '🧢' },
  { id: 'hat-cowboy', name: 'Cowboy hat', category: 'hat', price: 15, emoji: '🤠' },
  { id: 'outfit-dress', name: 'Green Dress', category: 'outfit', price: 0, emoji: '👗' },
  { id: 'outfit-ninja', name: 'Ninja attire', category: 'outfit', price: 25, emoji: '🥷' },
  { id: 'outfit-dino', name: 'Dinosaur costume', category: 'outfit', price: 90, emoji: '🦖' },
  { id: 'acc-sunglasses', name: 'Sunglasses', category: 'accessory', price: 0, emoji: '🕶️' },
  { id: 'acc-star', name: 'Star necklace', category: 'accessory', price: 7, emoji: '⭐' },
  { id: 'acc-bowtie', name: 'Blue Bowtie', category: 'accessory', price: 9, emoji: '🎀' },
];

/** Three weeks of believable sessions, improving over time, for the stats. */
export function sampleSessions(now = new Date()): FocusSession[] {
  const out: FocusSession[] = [];
  const DAY = 24 * 60 * 60 * 1000;
  for (let d = 20; d >= 1; d--) {
    if (d % 7 === 6) continue; // a rest day each week
    const base = new Date(now.getTime() - d * DAY);
    base.setHours(10, 0, 0, 0);
    const planned = 120;
    const improvement = (20 - d) / 20; // later days are better
    const focused = Math.round(planned * (0.5 + 0.45 * improvement));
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
