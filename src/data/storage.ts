// Saves Bubble's data on the phone with AsyncStorage.
// Install once:  npx expo install @react-native-async-storage/async-storage

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BubbleState, DuckState, FocusSettings, SyncState } from './types';
import { sampleSessions } from './sampleData';

const KEY = 'bubble/state/v2'; // v2 = hi-fi Figma data

export const DEFAULT_SETTINGS: FocusSettings = {
  blockedAppIds: [],
  allowedAppIds: [],
  allowedContactIds: [],
  focusBlocks: [{ id: 'b-default', days: [1, 2, 3, 4, 5], startMinute: 540, endMinute: 720 }], // Mon–Fri 9–12, as in the Figma
  useCalendar: false,
  blockingEnabled: false,
  calendarIds: [],
};

export const DEFAULT_DUCK: DuckState = {
  name: 'Bubble',
  connection: 'unpaired',
  accessories: [],
  coins: 70,
  owned: ['bg-blue', 'bg-yellow', 'hat-party', 'outfit-dress', 'acc-sunglasses'],
  wearing: { background: 'bg-yellow' },
};

export const CLEAN_SYNC: SyncState = {
  dirty: { profile: false, settings: false, duck: false },
  unsyncedSessionIds: [],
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
    sessions: sampleSessions(), // hard-coded history so Task 3 has data to show
    activeSession: null,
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
    return { ...parsed, settings: { ...DEFAULT_SETTINGS, ...parsed.settings }, duck: { ...DEFAULT_DUCK, ...parsed.duck }, sync: { ...CLEAN_SYNC, ...parsed.sync } };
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
