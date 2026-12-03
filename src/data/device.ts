// The phone's own data and permissions: contacts, calendars and notifications (Expo Go compatible).
//
// Every screen keeps its own friendly "Allow …?" dialog first (a soft ask, so people know why Bubble asks);
// "Allow" there then shows the real iOS permission sheet through these functions.
//
//   contacts       expo-contacts   → "Who can always reach you?" lists the real address book
//   calendars      expo-calendar   → "Calendar connected" lists the phone's calendars; busy times plan focus blocks
//   notifications  expo-notifications → a heads-up before blocked hours, and when a session ends
//
// Privacy: Bubble reads event start/end times only (never titles, guests or places), and only names
// for contacts. Nothing from the address book or calendar is uploaded; Supabase keeps only the ids chosen.
//
// On the web build or a simulator without these modules, each call falls back to the sample data
// (sampleData.ts) so the walkthrough still works.

let CalendarApi: typeof import("expo-calendar/legacy");
let ContactsApi: typeof import("expo-contacts/legacy");
let Notifications: typeof import("expo-notifications");

try {
  CalendarApi = require("expo-calendar/legacy");
} catch {
  console.log("Calendar module unavailable");
}

try {
  ContactsApi = require("expo-contacts/legacy");
} catch {
  console.log("Contacts module unavailable");
}

try {
  Notifications = require("expo-notifications");
} catch {
  console.log("Notifications module unavailable");
}
import { Platform } from "react-native";
import { formatMinute } from "./format";
import { CALENDARS, CONTACTS } from "./sampleData";
import { Contact, DayOfWeek, FocusBlock } from "./types";

export type Permission = "granted" | "denied" | "undetermined";

// Real phone data whenever the module is in this build. Expo Go has all three. A development build made
// before these packages were added doesn't, so those calls fall back to the sample data instead of crashing
// (each module is loaded with try/require above). Rebuild the dev client to get the real ones there too.
const native = Platform.OS === "ios" || Platform.OS === "android";
const hasContacts = () => native && !!ContactsApi;
const hasCalendar = () => native && !!CalendarApi;
const hasNotifications = () => native && !!Notifications;
/** False on the web build: no contacts, calendars or notifications there (sample data instead). */
export const onPhone = native;

function status(
  s: { status?: string; granted?: boolean } | undefined,
): Permission {
  if (!s) return "undetermined";
  if (s.granted || s.status === "granted") return "granted";
  return s.status === "denied" ? "denied" : "undetermined";
}

/* ---------------------------------- contacts ---------------------------------- */

export interface ContactsResult {
  permission: Permission;
  contacts: Contact[];
  sample: boolean; // true = the built-in sample list (web / no contacts module)
}

/** Ask for contacts (shows the iOS sheet the first time) and read names, A–Z. */
export async function loadContacts(ask = true): Promise<ContactsResult> {
  if (!hasContacts())
    return { permission: "granted", contacts: CONTACTS, sample: true };
  try {
    const perm = ask
      ? await ContactsApi.requestPermissionsAsync()
      : await ContactsApi.getPermissionsAsync();
    const permission = status(perm);
    if (permission !== "granted")
      return { permission, contacts: [], sample: false };
    const { data } = await ContactsApi.getContactsAsync({
      fields: [ContactsApi.Fields.FirstName, ContactsApi.Fields.LastName],
      sort: ContactsApi.SortTypes.FirstName,
    });
    const contacts = data
      .map((c) => ({
        id: c.id ?? "",
        name: (
          c.name || [c.firstName, c.lastName].filter(Boolean).join(" ")
        ).trim(),
      }))
      .filter((c) => c.id && c.name)
      .sort((a, b) => a.name.localeCompare(b.name));
    return { permission, contacts, sample: false };
  } catch {
    return { permission: "granted", contacts: CONTACTS, sample: true };
  }
}

/* ---------------------------------- calendars ---------------------------------- */

export interface PhoneCalendar {
  id: string;
  name: string;
  color?: string;
  account?: string; // "iCloud", "Gmail", …
}

export interface CalendarsResult {
  permission: Permission;
  calendars: PhoneCalendar[];
  sample: boolean;
}

/** A busy stretch from the calendar. Start/end only; Bubble never reads what the event is. */
export interface Busy {
  start: Date;
  end: Date;
}

/** Ask for calendar access (iOS sheet the first time) and list the phone's event calendars. */
export async function loadCalendars(ask = true): Promise<CalendarsResult> {
  if (!hasCalendar())
    return { permission: "granted", calendars: CALENDARS, sample: true };
  try {
    const perm = ask
      ? await CalendarApi.requestCalendarPermissionsAsync()
      : await CalendarApi.getCalendarPermissionsAsync();
    const permission = status(perm);
    if (permission !== "granted")
      return { permission, calendars: [], sample: false };
    const list = await CalendarApi.getCalendarsAsync(
      CalendarApi.EntityTypes.EVENT,
    );
    const calendars = list
      .map((c) => ({
        id: c.id,
        name: c.title,
        color: c.color,
        account: c.source?.name,
      }))
      .sort(
        (a, b) =>
          (a.account ?? "").localeCompare(b.account ?? "") ||
          a.name.localeCompare(b.name),
      );
    return { permission, calendars, sample: false };
  } catch {
    return { permission: "granted", calendars: CALENDARS, sample: true };
  }
}

/** Busy times between `from` and `to` in the chosen calendars. All-day events are skipped (they rarely mean "busy"). */
export async function busyTimes(
  calendarIds: string[],
  from: Date,
  to: Date,
): Promise<Busy[] | null> {
  if (!hasCalendar() || calendarIds.length === 0) return null;
  try {
    const perm = await CalendarApi.getCalendarPermissionsAsync();
    if (status(perm) !== "granted") return null;
    const events = await CalendarApi.getEventsAsync(calendarIds, from, to);
    return events
      .filter((e) => !e.allDay)
      .map((e) => ({ start: new Date(e.startDate), end: new Date(e.endDate) }))
      .filter((b) => b.end > b.start)
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  } catch {
    return null;
  }
}

/** The sample day the Figma shows (CS 147 lecture 9–10:20, lunch 12–1), used when no real calendar is readable. */
export function sampleBusy(day: Date): Busy[] {
  const at = (h: number, m: number) => {
    const d = new Date(day);
    d.setHours(h, m, 0, 0);
    return d;
  };
  return [
    { start: at(9, 0), end: at(10, 20) },
    { start: at(12, 0), end: at(13, 0) },
  ];
}

export interface PlanOptions {
  dayStart?: number; // minutes after midnight the workday starts (default 9:00)
  dayEnd?: number; // ends (default 18:00)
  minBlock?: number; // shortest focus block worth suggesting (default 45 min)
  maxBlock?: number; // longest block (default 120 min)
  maxBlocks?: number; // how many to suggest per day (default 2)
  buffer?: number; // minutes left free after an event (default 10)
}

/**
 * Time blocking from the calendar: find the free gaps between busy times on `day` and turn the
 * longest ones into focus blocks. Returned blocks use `days: [that weekday]` so they plug into the
 * same code as hand-made blocks; their ids start with "cal-".
 */
export function planFocusBlocks(
  day: Date,
  busy: Busy[],
  opts: PlanOptions = {},
): FocusBlock[] {
  const {
    dayStart = 9 * 60,
    dayEnd = 18 * 60,
    minBlock = 45,
    maxBlock = 120,
    maxBlocks = 2,
    buffer = 10,
  } = opts;
  const dayOf = new Date(day);
  dayOf.setHours(0, 0, 0, 0);
  const minuteOf = (d: Date) =>
    Math.round((d.getTime() - dayOf.getTime()) / 60_000);
  const taken = busy
    .map(
      (b) =>
        [
          Math.max(dayStart, minuteOf(b.start)),
          Math.min(dayEnd, minuteOf(b.end) + buffer),
        ] as const,
    )
    .filter(([s, e]) => e > dayStart && s < dayEnd && e > s)
    .sort((a, b) => a[0] - b[0]);

  const gaps: [number, number][] = [];
  let cursor = dayStart;
  for (const [s, e] of taken) {
    if (s > cursor) gaps.push([cursor, s]);
    cursor = Math.max(cursor, e);
  }
  if (cursor < dayEnd) gaps.push([cursor, dayEnd]);

  const weekday = day.getDay() as DayOfWeek;
  return gaps
    .filter(([s, e]) => e - s >= minBlock)
    .sort((a, b) => b[1] - b[0] - (a[1] - a[0])) // longest first
    .slice(0, maxBlocks)
    .map(([s, e]) => {
      const start = Math.ceil(s / 15) * 15; // start on a quarter hour
      const end = Math.min(e, start + maxBlock);
      return {
        id: `cal-${weekday}-${start}`,
        days: [weekday],
        startMinute: start,
        endMinute: end,
      };
    })
    .filter((b) => b.endMinute - b.startMinute >= minBlock)
    .sort((a, b) => a.startMinute - b.startMinute);
}

/** "10:30 AM – 12:00 PM" */
export const blockLabel = (b: FocusBlock) =>
  `${formatMinute(b.startMinute)} – ${formatMinute(b.endMinute)}`;

/* -------------------------------- notifications -------------------------------- */

let handlerSet = false;

/** Show Bubble's notifications even while the app is open. Safe to call more than once. */
export function setUpNotifications() {
  if (!hasNotifications() || handlerSet) return;
  handlerSet = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // module missing (old dev build): notifications stay off
  }
}

export async function notificationPermission(ask = false): Promise<Permission> {
  if (!hasNotifications()) return "undetermined";
  try {
    const perm = ask
      ? await Notifications.requestPermissionsAsync()
      : await Notifications.getPermissionsAsync();
    return status(perm);
  } catch {
    return "undetermined";
  }
}

export interface ReminderPlan {
  duckName: string;
  blocks: FocusBlock[]; // weekly blocks (hand-made)
  todayBlocks: FocusBlock[]; // one-off blocks for today/tomorrow (from the calendar)
  todayDate: Date; // the day `todayBlocks` belong to
  minutesBefore?: number; // default 10 ("A reminder 10 minutes before blocking starts")
}

/**
 * Replace Bubble's scheduled reminders: a heads-up `minutesBefore` each focus block and a note when it ends.
 * Weekly blocks repeat every week; calendar blocks are scheduled once for their day.
 * Returns how many were scheduled (0 if notifications are off).
 */
export async function scheduleBlockReminders(
  plan: ReminderPlan,
): Promise<number> {
  if (!hasNotifications()) return 0;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if ((await notificationPermission()) !== "granted") return 0;
    const before = plan.minutesBefore ?? 10;
    let n = 0;
    for (const b of plan.blocks) {
      for (const day of b.days) {
        const m = (b.startMinute - before + 1440) % 1440;
        const dayShift = b.startMinute - before < 0 ? -1 : 0;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Focus starts at ${formatMinute(b.startMinute)}`,
            body: `${plan.duckName} is getting ready. Your blocked apps lock in ${before} minutes.`,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: ((day + dayShift + 7) % 7) + 1,
            hour: Math.floor(m / 60),
            minute: m % 60,
          },
        });
        n++;
      }
    }
    for (const b of plan.todayBlocks) {
      const at = new Date(plan.todayDate);
      at.setHours(0, b.startMinute - before, 0, 0);
      if (at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Focus time at ${formatMinute(b.startMinute)}`,
          body: `Your calendar is free until ${formatMinute(b.endMinute)}. ${plan.duckName} saved it for focus.`,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
        },
      });
      n++;
    }
    return n;
  } catch {
    return 0;
  }
}

/** A one-off notification now (e.g. "Session done · +5 coins"). */
export async function notifyNow(title: string, body: string): Promise<void> {
  if (!hasNotifications()) return;
  try {
    if ((await notificationPermission()) !== "granted") return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // ignore
  }
}
