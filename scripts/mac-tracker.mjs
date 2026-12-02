#!/usr/bin/env node
// Bubble Mac tracker — like Screen Time for your MacBook, feeding the duck's Focus score.
//
// Every 5 seconds it checks:
//   • which app is in front (VS Code, Chrome, Discord…)
//   • which website is open, when that app is a browser (only the site name, e.g. youtube.com — never the full URL)
//   • whether the mouse and keyboard have been idle for over a minute
// It sorts the time into productive / distracting / neutral / idle and, every minute, saves today's
// minutes per app and site to Supabase (table computer_usage) as your Bubble account.
// No screenshots or screen recording: app + site + idle is enough to tell work from procrastinating.
//
// Focus sessions (Start in the app, a focus block, or the duck's button — all saved in Supabase focus_gate):
//   • turns on the Mac's "Bubble" Focus by running the Shortcut "Bubble Focus On" (and "Bubble Focus Off" after),
//     so only the people/apps allowed in that Focus can notify you. With "Share Across Devices" on in
//     System Settings → Focus, the iPhone follows.
//   • closes distracting browser tabs and quits distracting apps, with a notification, and logs each one
//     (it lowers the duck's health, like opening a blocked app on the phone).
//
// Run:   npm run track          (needs BUBBLE_EMAIL and BUBBLE_PASSWORD in .env — your Bubble login)
// Test:  npm run track -- --once  (prints one sample and what it would count, sends nothing)
//
// The first time, macOS asks whether Terminal may control Chrome / Safari: click OK so it can read the site.
// Change what counts as productive or distracting with BUBBLE_PRODUCTIVE / BUBBLE_DISTRACTING in .env
// (comma-separated app names or sites, added to the lists below).

import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SAMPLE_MS = 5_000;
const SAVE_MS = 60_000;
const IDLE_AFTER_S = 60;
const GATE_MS = 5_000;

// ---------- settings (.env) ----------
const env = { ...process.env };
try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
} catch {}

const URL_ = env.EXPO_PUBLIC_SUPABASE_URL || 'https://omqlzjktrpdqwjddunqg.supabase.co';
const KEY =
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9tcWx6amt0cnBkcXdqZGR1bnFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5Mjc5MjQsImV4cCI6MjExMTUwMzkyNH0.HRfo7o70RO3L26iTTAECOUlSWpZ9YpR-lpXWMCsEtDw';
const ONCE = process.argv.includes('--once');

const list = (s) => (s || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
const PRODUCTIVE = [
  // apps
  'code', 'visual studio code', 'cursor', 'xcode', 'terminal', 'iterm2', 'warp', 'android studio', 'figma',
  'notion', 'obsidian', 'microsoft word', 'microsoft excel', 'microsoft powerpoint', 'pages', 'numbers',
  'keynote', 'preview', 'zoom.us', 'github desktop', 'expo orbit', 'simulator', 'arduino ide', 'goodnotes',
  'claude', 'chatgpt',
  // sites
  'docs.google.com', 'drive.google.com', 'slides.google.com', 'sheets.google.com', 'github.com', 'canvas.stanford.edu',
  'stanford.edu', 'cs147.stanford.edu', 'ed.stanford.edu', 'edstem.org', 'overleaf.com', 'stackoverflow.com',
  'developer.apple.com', 'docs.expo.dev', 'expo.dev', 'supabase.com', 'reactnative.dev', 'figma.com', 'canva.com',
  'notion.so', 'claude.ai', 'chatgpt.com', 'scholar.google.com', 'gradescope.com', 'piazza.com',
  ...list(env.BUBBLE_PRODUCTIVE),
];
const DISTRACTING = [
  // apps
  'discord', 'steam', 'tv', 'netflix', 'facetime', 'whatsapp', 'telegram', 'roblox', 'minecraft', 'league of legends',
  // sites
  'youtube.com', 'instagram.com', 'tiktok.com', 'x.com', 'twitter.com', 'reddit.com', 'facebook.com', 'netflix.com',
  'twitch.tv', 'hulu.com', 'disneyplus.com', 'max.com', 'pinterest.com', 'snapchat.com', 'tumblr.com', 'primevideo.com',
  'shein.com', 'amazon.com', 'espn.com', '9gag.com', 'buzzfeed.com', 'web.whatsapp.com', 'messenger.com',
  ...list(env.BUBBLE_DISTRACTING),
];
const BROWSERS = {
  'Google Chrome': 'chrome',
  'Arc': 'chrome',
  'Brave Browser': 'chrome',
  'Microsoft Edge': 'chrome',
  'Safari': 'safari',
};

// ---------- reading the Mac ----------
async function frontApp() {
  // lsappinfo needs no permission (unlike System Events).
  const { stdout: asn } = await run('lsappinfo', ['front']);
  const { stdout } = await run('lsappinfo', ['info', '-only', 'name', asn.trim()]);
  const m = stdout.match(/"(?:LSDisplayName|name)"\s*=\s*"([^"]+)"/i);
  return m ? m[1] : 'Unknown';
}

async function idleSeconds() {
  const { stdout } = await run('ioreg', ['-c', 'IOHIDSystem', '-d', '4']);
  const m = stdout.match(/"HIDIdleTime"\s*=\s*(\d+)/);
  return m ? Number(m[1]) / 1e9 : 0;
}

async function browserSite(app) {
  const kind = BROWSERS[app];
  if (!kind) return '';
  const script =
    kind === 'safari'
      ? 'tell application "Safari" to if (count of windows) > 0 then return URL of current tab of front window'
      : `tell application "${app}" to if (count of windows) > 0 then return URL of active tab of front window`;
  try {
    const { stdout } = await run('osascript', ['-e', script], { timeout: 3000 });
    const host = new URL(stdout.trim()).hostname.replace(/^www\./, '').replace(/^m\./, '');
    return host;
  } catch {
    return ''; // no window, a non-web page, or the user said no to the permission prompt
  }
}

const matches = (name, rules) => {
  const n = name.toLowerCase();
  return rules.some((r) => n === r || (r.includes('.') && (n === r || n.endsWith('.' + r))));
};

export function categorize(app, site, idle) {
  if (idle) return 'idle';
  if (site) {
    if (matches(site, DISTRACTING)) return 'distracting';
    if (matches(site, PRODUCTIVE)) return 'productive';
    return 'neutral';
  }
  if (matches(app, DISTRACTING)) return 'distracting';
  if (matches(app, PRODUCTIVE)) return 'productive';
  return 'neutral';
}

async function sample() {
  const [app, idle] = await Promise.all([frontApp(), idleSeconds()]);
  const isIdle = idle >= IDLE_AFTER_S;
  const site = isIdle ? '' : await browserSite(app);
  return { app: isIdle ? '(idle)' : app, rawApp: app, site, category: categorize(app, site, isIdle) };
}

// ---------- Supabase (signed in as you, so row-level security keeps it private) ----------
let session = null;

async function auth(body, grant) {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.msg || `sign-in failed (${r.status})`);
  session = { token: j.access_token, refresh: j.refresh_token, userId: j.user.id, expires: Date.now() + (j.expires_in - 60) * 1000 };
}

async function token() {
  if (!session) await auth({ email: env.BUBBLE_EMAIL, password: env.BUBBLE_PASSWORD }, 'password');
  else if (Date.now() > session.expires) await auth({ refresh_token: session.refresh }, 'refresh_token');
  return session.token;
}

async function rest(path, init = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.status === 204 || init.method === 'POST' ? null : r.json();
}

// ---------- focus: Bubble Focus + blocking ----------
let focusing = false;
let shortcutsKnown = null; // names of the user's Shortcuts
const lastBlocked = new Map(); // what → time, so one site isn't logged every 5 seconds

async function hasShortcut(name) {
  if (!shortcutsKnown) {
    try {
      const { stdout } = await run('shortcuts', ['list']);
      shortcutsKnown = new Set(stdout.split('\n').map((x) => x.trim()));
    } catch {
      shortcutsKnown = new Set();
    }
  }
  return shortcutsKnown.has(name);
}

async function runShortcut(name) {
  if (!(await hasShortcut(name))) {
    console.log(`(No Shortcut named "${name}" on this Mac — make one with the "Set Focus" action to switch Bubble Focus.)`);
    return;
  }
  run('shortcuts', ['run', name]).catch((e) => console.error(`Shortcut "${name}" failed:`, e.message));
}

const notify = (msg) =>
  run('osascript', ['-e', `display notification ${JSON.stringify(msg)} with title "Bubble"`]).catch(() => {});

async function checkGate() {
  try {
    const rows = await rest(`focus_gate?select=focus_until,unlocked_until,blocking_enabled&user_id=eq.${session.userId}`);
    const g = rows[0];
    const now = Date.now();
    const on = !!g && g.blocking_enabled && !!g.focus_until && Date.parse(g.focus_until) > now && !(g.unlocked_until && Date.parse(g.unlocked_until) > now);
    if (on !== focusing) {
      focusing = on;
      console.log(new Date().toLocaleTimeString(), on ? '🔒 Focus ON — blocking distracting apps and sites' : '🔓 Focus OFF');
      notify(on ? 'Focus on. Distracting apps and sites are blocked.' : 'Focus session over. Nice work!');
      runShortcut(on ? 'Bubble Focus On' : 'Bubble Focus Off');
    }
  } catch (e) {
    // offline: keep the last state
  }
}

async function block(s, rawApp) {
  const what = s.site || rawApp;
  try {
    if (s.site) {
      const kind = BROWSERS[rawApp];
      const script =
        kind === 'safari'
          ? 'tell application "Safari" to close current tab of front window'
          : `tell application "${rawApp}" to close active tab of front window`;
      await run('osascript', ['-e', script], { timeout: 3000 });
    } else {
      await run('osascript', ['-e', `quit app ${JSON.stringify(rawApp)}`], { timeout: 3000 });
    }
  } catch (e) {
    console.error(`Could not close ${what}:`, e.message);
  }
  const last = lastBlocked.get(what) ?? 0;
  if (Date.now() - last > 60_000) {
    lastBlocked.set(what, Date.now());
    notify(`${what} is blocked while you focus.`);
    console.log(new Date().toLocaleTimeString(), `⛔ blocked ${what}`);
    rest('duck_signals', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        client_id: `mac-${Date.now()}`,
        user_id: session.userId,
        source: 'phone',
        type: 'blocked_app_open',
        value: { app: what, device: 'mac' },
        occurred_at: new Date().toISOString(),
      }),
    }).catch(() => {});
  }
}

// ---------- counting ----------
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rowKey = (app, site) => `${app}\u0000${site}`;

let day = dayKey();
let totals = new Map(); // rowKey → { app, site, category, seconds }
const dirty = new Set();

async function loadToday() {
  // Continue today's totals if the tracker was restarted.
  const rows = await rest(`computer_usage?select=app,site,category,minutes&day=eq.${day}`);
  totals = new Map(rows.map((r) => [rowKey(r.app, r.site), { app: r.app, site: r.site, category: r.category, seconds: r.minutes * 60 }]));
}

function count(s, seconds) {
  const now = dayKey();
  if (now !== day) {
    day = now;
    totals = new Map();
  }
  const k = rowKey(s.app, s.site);
  const t = totals.get(k) ?? { app: s.app, site: s.site, category: s.category, seconds: 0 };
  t.seconds += seconds;
  t.category = s.category;
  totals.set(k, t);
  dirty.add(k);
}

async function save() {
  if (!dirty.size) return;
  const keys = [...dirty];
  dirty.clear();
  const rows = keys
    .map((k) => totals.get(k))
    .filter(Boolean)
    .map((t) => ({ user_id: session.userId, day, app: t.app.slice(0, 120), site: t.site.slice(0, 120), category: t.category, minutes: Math.min(1440, Math.round(t.seconds / 60)), updated_at: new Date().toISOString() }));
  try {
    await rest('computer_usage?on_conflict=user_id,day,app,site', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
  } catch (e) {
    keys.forEach((k) => dirty.add(k)); // retry next minute
    console.error('Could not save (will retry):', e.message);
  }
}

function summary() {
  const by = { productive: 0, distracting: 0, neutral: 0, idle: 0 };
  for (const t of totals.values()) by[t.category] += t.seconds / 60;
  return Object.entries(by).map(([k, v]) => `${k} ${Math.round(v)}m`).join(' · ');
}

// ---------- main ----------
if (process.platform !== 'darwin') {
  console.error('The Mac tracker only runs on macOS.');
  process.exit(1);
}

if (ONCE) {
  const s = await sample();
  console.log(s);
  process.exit(0);
}

if (!env.BUBBLE_EMAIL || !env.BUBBLE_PASSWORD) {
  console.error('Add your Bubble login to .env:\n  BUBBLE_EMAIL=you@stanford.edu\n  BUBBLE_PASSWORD=yourpassword');
  process.exit(1);
}

try {
  await token();
  await loadToday();
} catch (e) {
  console.error('Could not sign in to Bubble:', e.message);
  process.exit(1);
}
console.log(`Bubble Mac tracker on for ${env.BUBBLE_EMAIL}. Today so far: ${summary()}`);
console.log('Leave this running. Ctrl+C to stop.');
await checkGate();
setInterval(checkGate, GATE_MS);

let last = Date.now();
let lastLine = '';
setInterval(async () => {
  const now = Date.now();
  const seconds = Math.min(30, (now - last) / 1000); // a sleeping Mac doesn't count
  last = now;
  try {
    const s = await sample();
    count(s, seconds);
    if (focusing && s.category === 'distracting') await block(s, s.rawApp);
    const line = `${s.category.padEnd(11)} ${s.app}${s.site ? ' — ' + s.site : ''}`;
    if (line !== lastLine) console.log(new Date().toLocaleTimeString(), line);
    lastLine = line;
  } catch (e) {
    console.error('Sample failed:', e.message);
  }
}, SAMPLE_MS);

setInterval(async () => {
  await save();
  console.log(new Date().toLocaleTimeString(), 'saved · today:', summary());
}, SAVE_MS);

process.on('SIGINT', async () => {
  await save();
  if (focusing && (await hasShortcut('Bubble Focus Off'))) await run('shortcuts', ['run', 'Bubble Focus Off']).catch(() => {});
  console.log('\nSaved. Bye!');
  process.exit(0);
});
