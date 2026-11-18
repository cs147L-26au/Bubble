// External API: a daily line for the duck from ZenQuotes (https://zenquotes.io, no key needed).
// Cached for the day so the app makes one request per day, with a built-in line if offline.
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Quote {
  text: string;
  author: string;
  fromApi: boolean;
}

const CACHE_KEY = 'bubble/quote';
const FALLBACKS: Quote[] = [
  { text: 'Small steps every day add up.', author: 'Bubble', fromApi: false },
  { text: 'Rest is part of the work.', author: 'Bubble', fromApi: false },
  { text: 'One focused hour beats three distracted ones.', author: 'Bubble', fromApi: false },
];

export async function getDailyQuote(): Promise<Quote> {
  const today = new Date().toDateString();
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    if (cached) {
      const c = JSON.parse(cached) as { day: string; quote: Quote };
      if (c.day === today) return c.quote;
    }
  } catch {}

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch('https://zenquotes.io/api/today', { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = (await res.json()) as { q?: string; a?: string }[];
    const q = body?.[0];
    if (!q?.q || /too many requests/i.test(q.q)) throw new Error('No quote in response');
    const quote: Quote = { text: q.q.trim(), author: (q.a ?? 'Unknown').trim(), fromApi: true };
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ day: today, quote })).catch(() => {});
    return quote;
  } finally {
    clearTimeout(timeout);
  }
}

/** Used when the request fails, so the card never shows blank. */
export function fallbackQuote(): Quote {
  return FALLBACKS[new Date().getDate() % FALLBACKS.length];
}
