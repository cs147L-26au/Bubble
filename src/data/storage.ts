// Saves Bubble's data on the phone with AsyncStorage.
// Install once:  npx expo install @react-native-async-storage/async-storage

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BubbleState, DuckState, FocusSettings, SyncState } from './types';
import { sampleSessions } from './sampleData';
import { cloudEnabled } from './supabase';

const KEY = 'bubble/state/v2'; // v2 = hi-fi Figma data

/** Settings · Notifications, exactly as the Figma shows them (streak is off). */
export const NOTIFICATION_DEFAULTS: Record<string, boolean> = {
  beforeBlockedHours: true,
  duckHealth: true,
  coinsEarned: true,
  streak: false,
  weeklyRecap: true,
};

export const DEFAULT_SETTINGS: FocusSettings = {
  blockedAppIds: [],
  allowedAppIds: [],
  allowedContactIds: [],
  focusBlocks: [{ id: 'b-default', days: [1, 2, 3, 4, 5], startMinute: 540, endMinute: 720 }], // Mon–Fri 9–12, as in the Figma
  useCalendar: false,
  blockingEnabled: false,
  calendarIds: [],
  notificationPrefs: NOTIFICATION_DEFAULTS,
};

export const DEFAULT_DUCK: DuckState = {
  name: 'Pip',
  connection: 'unpaired',
  accessories: [],
  coins: 70,
  owned: ['bg-blue', 'bg-yellow', 'hat-party', 'outfit-dress', 'acc-sunglasses'],
  wearing: { background: 'bg-yellow' },
  coinEvents: [],
};

export const CLEAN_SYNC: SyncState = {
  dirty: { profile: false, settings: false, duck: false, health: false },
  unsyncedSessionIds: [],
  unsyncedSignalIds: [],
  lastSyncedAt: null,
  error: null,
};

export function initialState(): BubbleState {
  return {
    version: 1,
    user: null,
    onboardingComplete: false,
    settings: DEFAULT_SETTINGS,
    duck: DEFAULT_DUCK,
    // With Supabase, history is real (sessions + duck signals in the account; "Add demo history" in Settings
    // seeds an account for demos). Without keys, the phone-only build shows 3 sample weeks so charts aren't empty.
    sessions: cloudEnabled ? [] : sampleSessions(),
    activeSession: null,
    signals: [],
    healthHistory: [],
    device: null,
    sync: CLEAN_SYNC,
  };
}

export async function loadState(): Promise<BubbleState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as BubbleState;
    if (parsed.version !== 1) return initialState();
    // fill in settings added after this phone first saved
    return {
      ...parsed,
      // a signed-in account shows only its real history, never the old built-in sample weeks
      sessions: parsed.user?.cloud ? parsed.sessions.filter((s) => !s.id.startsWith('sample-')) : parsed.sessions,
      signals: parsed.signals ?? [],
      healthHistory: parsed.healthHistory ?? [],
      device: parsed.device ?? null,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      duck: { ...DEFAULT_DUCK, ...parsed.duck, name: parsed.duck?.name === 'Bubble' ? DEFAULT_DUCK.name : parsed.duck?.name ?? DEFAULT_DUCK.name },
      sync: { ...CLEAN_SYNC, ...parsed.sync, dirty: { ...CLEAN_SYNC.dirty, ...parsed.sync?.dirty } },
    };
  } catch {
    return initialState();
  }
}

export async function saveState(state: BubbleState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

/** For testers: wipe everything and start onboarding again. */
export async function resetState(): Promise<BubbleState> {
  await AsyncStorage.removeItem(KEY);
  return initialState();
}
