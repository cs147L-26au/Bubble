// Bubble data models.
// Everything the app saves lives in one BubbleState object, stored on the phone (see storage.ts).

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

/** One block of focus time, e.g. Mon–Fri 9:00–12:00. Times are minutes after midnight. */
export interface FocusBlock {
  id: string;
  days: DayOfWeek[];
  startMinute: number; // 540 = 9:00
  endMinute: number;   // 720 = 12:00
}

/** An app the user can block or allow through. */
export interface AppInfo {
  id: string;        // e.g. "instagram"
  name: string;      // e.g. "Instagram"
  kind: 'distracting' | 'essential'; // distracting = can be blocked; essential = can always get through
  icon?: string;     // Feather icon name for essential apps
  extra?: boolean;   // "Add an app" list: apps you can add besides the main picker
  letter?: string;   // shown instead of a logo when we have no picture for the app
  color?: string;
}

/** A person who can still reach the user during focus time. */
export interface Contact {
  id: string;
  name: string;
}

/** Everything chosen in onboarding (Task 1) and editable in Settings (Task 2). */
export interface FocusSettings {
  blockedAppIds: string[];
  allowedAppIds: string[];      // apps that can still send notifications
  allowedContactIds: string[];  // people who can still reach you
  focusBlocks: FocusBlock[];
  useCalendar: boolean;         // "choose the calendar option" (Wizard of Oz for now)
  blockingEnabled: boolean;     // master switch; turning it off asks first (HE #35)
  calendarIds: string[];        // calendars chosen on "Calendar connected"
  notificationPrefs?: Record<string, boolean>; // Settings · Notifications switches
  /** HE #46: your own call on a computer app or site ("youtube.com" → productive), over the tracker's built-in lists. */
  computerOverrides?: Record<string, 'productive' | 'distracting' | 'neutral'>;
  /** HE #48: sleep only counts toward Rest if the user turns it on (off by default), against their own target. */
  sleepTracking?: boolean;
  sleepGoalMinutes?: number;
}

export interface UserProfile {
  id: string;        // Supabase auth user id when signed in to the cloud
  name: string;
  email: string;
  createdAt: string; // ISO date
  cloud?: boolean;   // true = account lives in Supabase and changes sync
  passwordChangedAt?: string; // for "Password · Last changed in October" (Settings · Account)
}

/** What still needs to reach Supabase. Saved with the state so nothing is lost offline. */
export interface SyncState {
  dirty: { profile: boolean; settings: boolean; duck: boolean; health?: boolean };
  unsyncedSessionIds: string[];
  unsyncedSignalIds?: string[];   // phone-made signals (blocked-app opens) not yet in Supabase
  lastSyncedAt: string | null;
  error: string | null;
}

export type DuckConnection = 'unpaired' | 'pairing' | 'paired';

export type ItemCategory = 'background' | 'hat' | 'outfit' | 'accessory';

/** One line of the coin wallet's "Recent" list: coins earned or spent. */
export interface CoinEvent {
  id: string;
  label: string;      // "Blocked hours kept · 9 AM–12 PM", "Stanford Hat"
  amount: number;     // +12 earned, −10 spent
  at: string;         // ISO date-time
}

export interface DuckState {
  name: string;
  connection: DuckConnection;
  accessories: string[];                               // legacy, unused
  coins: number;                                       // 70 = the balance in the Figma
  owned: string[];                                     // item ids bought
  wearing: Partial<Record<ItemCategory, string>>;      // one item per category
  coinEvents?: CoinEvent[];                            // newest first, wallet "Recent"
}

/** One finished (or abandoned) focus session. Feeds stats and duck health (Task 3). */
export interface FocusSession {
  id: string;
  start: string;             // ISO date-time
  end: string;               // ISO date-time
  plannedMinutes: number;
  focusedMinutes: number;    // time not spent in blocked apps
  distractedMinutes: number; // time spent in blocked apps
}

export type DuckMood = 'healthy' | 'okay' | 'sick';

export interface DuckHealth {
  score: number;  // 0–100, shown on the home screen
  focus: number;  // 0–100
  rest: number;   // 0–100
  streakDays: number;
  mood: DuckMood;
}

/** A focus session the user started from Home (outside or inside scheduled hours). */
export interface ActiveSession {
  start: string;            // ISO date-time
  plannedMinutes: number;
  pausedUntil?: string;     // ISO date-time while "Pause 15 min" is on
  blockId?: string;         // set when a focus block started it on its own (time blocking); ends with the block
}

/** A calendar on the phone (Apple Calendar, with its iCloud / Google / Outlook accounts). */
export interface PhoneCalendar {
  id: string;
  name: string;
  color?: string;
  account?: string;
}

/** What the physical duck (or the phone) reported. Stored in Supabase `duck_signals`. */
export type DuckSignalType = 'phone_docked' | 'phone_undocked' | 'button' | 'squeeze' | 'heartbeat' | 'blocked_app_open';

export interface DuckSignal {
  id: string;                    // client_id in Supabase (duck: "<device>:<id>", phone: "sig-…"), or "srv-<row id>"
  type: DuckSignalType;
  source: 'duck' | 'phone';
  at: string;                    // ISO date-time it happened
  value?: Record<string, unknown>; // e.g. { app: 'instagram' } for blocked_app_open
}

/** A physical duck paired to this account (Supabase `duck_devices`). */
export interface DuckDevice {
  id: string;                    // "duck-001"
  name: string;
  battery: number | null;
  firmware: string | null;
  lastSeenAt: string | null;
}

/** Minutes on one app (and website, for browsers) on one day, from the Mac tracker (Supabase `computer_usage`). */
export type ComputerCategory = 'productive' | 'distracting' | 'neutral' | 'idle';
export interface ComputerUsage {
  day: string;                   // local date, "2026-11-20"
  app: string;                   // "Visual Studio Code", or "(idle)"
  site: string;                  // "youtube.com" when the app is a browser, else ""
  category: ComputerCategory;
  minutes: number;
}

/** One day's raw numbers behind the duck's health. Sleep/breaks/late phone are null without duck data. */
export interface DayMetrics {
  day: string;                   // local date, "2026-11-20"
  focusedMinutes: number;
  longestStretchMinutes: number;
  blockedOpens: number;
  sleepMinutes: number | null;   // the night that ended this morning
  breaks: number | null;         // daytime stretches of 10+ min with the phone on the duck
  latePhoneMinutes: number | null; // phone use after midnight before going on the duck
  productiveMinutes: number | null;  // computer time on work apps/sites (Mac tracker); null = no tracker data
  distractingMinutes: number | null; // computer time on distracting apps/sites
  idleMinutes: number | null;        // at the computer but no mouse/keyboard for 1+ min
}

/** One row of health history (Supabase `health_days`). */
export interface HealthDay extends DuckHealth, DayMetrics {}

export interface BubbleState {
  version: 1;
  user: UserProfile | null;
  onboardingComplete: boolean;
  settings: FocusSettings;
  duck: DuckState;
  sessions: FocusSession[];
  activeSession?: ActiveSession | null;
  signals?: DuckSignal[];        // last ~30 days, newest last (no heartbeats)
  gateToken?: string;            // private token for the iPhone Shortcut that blocks apps during focus (focus_gate)
  computerUsage?: ComputerUsage[]; // last ~14 days of Mac tracker minutes, from Supabase
  healthHistory?: HealthDay[];   // saved daily scores from Supabase, for days this phone has no data for
  device?: DuckDevice | null;    // the physical duck, once linked
  phoneContacts?: Contact[];     // the address book, read after the contacts permission (stays on the phone)
  phoneCalendars?: PhoneCalendar[]; // the phone's calendars, read after the calendar permission
  calendarBlocks?: { day: string; blocks: FocusBlock[] }; // today's focus blocks planned from free calendar time
  skippedBlock?: string;
  notificationsSeenAt?: string;  // last time the Notifications screen was opened (for "new" dots)         // "<day>:<blockId>" the user ended early, so it doesn't start again today
  sync: SyncState;
}
