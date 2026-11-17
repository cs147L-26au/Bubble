// Saves Bubble's data on the phone with AsyncStorage.
// Install once:  npx expo install @react-native-async-storage/async-storage

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BubbleState, FocusSettings } from './types';
import { sampleSessions } from './sampleData';

const KEY = 'bubble/state/v1';

export const DEFAULT_SETTINGS: FocusSettings = {
  blockedAppIds: [],
  allowedAppIds: ['phone', 'messages'],
  allowedContactIds: [],
  focusBlocks: [],
  useCalendar: false,
};

export function initialState(): BubbleState {
  return {
    version: 1,
    user: null,
    onboardingComplete: false,
    settings: DEFAULT_SETTINGS,
    duck: { name: 'Bubble', connection: 'unpaired', accessories: [] },
    sessions: sampleSessions(), // hard-coded history so Task 3 has data to show
    activeSession: null,
  };
}

export async function loadState(): Promise<BubbleState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as BubbleState;
    return parsed.version === 1 ? parsed : initialState();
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
