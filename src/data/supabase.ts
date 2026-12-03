// Supabase client. Bubble's project address and its public (anon) key are built in, so every teammate's
// app talks to the same real backend even without a .env file. The anon key is meant to be public: it
// ships inside every app build anyway, and row-level security in the database decides what each signed-in
// user can read or write. (Never put the service-role key here; that one stays in Supabase.)
// A .env file can still point at another project:
//   EXPO_PUBLIC_SUPABASE_URL=...
//   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const BUBBLE_URL = 'https://omqlzjktrpdqwjddunqg.supabase.co';
const BUBBLE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9tcWx6amt0cnBkcXdqZGR1bnFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyMDI3NTQsImV4cCI6MjExMDc3ODc1NH0.HRfo7o70RO3L26iTTAECOUlSWpZ9YpR-lpXWMCsEtDw';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || BUBBLE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || BUBBLE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;

export const cloudEnabled = supabase !== null;
export const supabaseUrl = url;

// Refresh the login token only while the app is open (Supabase's recommended React Native setup).
if (supabase) {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
