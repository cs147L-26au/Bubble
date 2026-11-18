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
}

export interface UserProfile {
  id: string;        // Supabase auth user id when signed in to the cloud
  name: string;
  email: string;
  createdAt: string; // ISO date
  cloud?: boolean;   // true = account lives in Supabase and changes sync
}

/** What still needs to reach Supabase. Saved with the state so nothing is lost offline. */
export interface SyncState {
  dirty: { profile: boolean; settings: boolean; duck: boolean };
  unsyncedSessionIds: string[];
  lastSyncedAt: string | null;
  error: string | null;
}

export type DuckConnection = 'unpaired' | 'pairing' | 'paired';

export type ItemCategory = 'background' | 'hat' | 'outfit' | 'accessory';

export interface DuckState {
  name: string;
  connection: DuckConnection;
  accessories: string[];                               // legacy, unused
  coins: number;                                       // "Balance $70" in My Duck
  owned: string[];                                     // item ids bought
  wearing: Partial<Record<ItemCategory, string>>;      // one item per category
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
}

export interface BubbleState {
  version: 1;
  user: UserProfile | null;
  onboardingComplete: boolean;
  settings: FocusSettings;
  duck: DuckState;
  sessions: FocusSession[];
  activeSession?: ActiveSession | null;
  sync: SyncState;
}
