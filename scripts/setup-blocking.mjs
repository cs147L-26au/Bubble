#!/usr/bin/env node
// One-command setup for One Sec-style app blocking (run on the Mac):   npm run setup-blocking
//
// 1. Signs in to Bubble with BUBBLE_EMAIL / BUBBLE_PASSWORD from .env and reads your private focus-gate link.
// 2. Builds a ready-made Shortcut, "Bubble Check":
//        Get Contents of URL (your link) → If it has any value → Open URLs (it)
//    The link answers with Bubble's block screen only while you're in a focus session (Start in the app, a focus
//    block, or the duck's button), and with nothing otherwise, so outside focus your apps open normally.
// 3. Signs it with macOS's `shortcuts sign` and opens it, so you can tap "Add Shortcut". It syncs to your iPhone
//    through iCloud.
// Then, on the iPhone (Apple only lets you create automations yourself): Shortcuts → Automation → + → App →
// choose Instagram, TikTok… → Is Opened → Run Immediately → Next → pick "Bubble Check".
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

const run = promisify(execFile);

// ---------- settings ----------
const env = { ...process.env };
try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
} catch {}
const appConfig = readFileSync(new URL('../src/data/supabase.ts', import.meta.url), 'utf8');
const fromApp = (name) => appConfig.match(new RegExp(`${name}\\s*=\\s*['"]([^'"]+)['"]`))?.[1];
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL || fromApp('BUBBLE_URL');
const KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY || fromApp('BUBBLE_ANON_KEY');

if (process.platform !== 'darwin') {
  console.error('Run this on your Mac (it uses the Shortcuts app).');
  process.exit(1);
}
if (!env.BUBBLE_EMAIL || !env.BUBBLE_PASSWORD) {
  console.error('Add your Bubble login to .env first:\n  BUBBLE_EMAIL=...\n  BUBBLE_PASSWORD=...');
  process.exit(1);
}

// ---------- 1. your private link ----------
const auth = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: env.BUBBLE_EMAIL, password: env.BUBBLE_PASSWORD }),
}).then((r) => r.json());
if (!auth.access_token) {
  console.error('Could not sign in to Bubble:', auth.error_description || auth.msg || 'check BUBBLE_EMAIL / BUBBLE_PASSWORD');
  process.exit(1);
}
const headers = { apikey: KEY, Authorization: `Bearer ${auth.access_token}`, 'Content-Type': 'application/json' };
const userId = auth.user.id;

let [gate] = await fetch(`${URL_}/rest/v1/focus_gate?select=token,open_url&user_id=eq.${userId}`, { headers }).then((r) => r.json());
if (!gate) {
  [gate] = await fetch(`${URL_}/rest/v1/focus_gate?on_conflict=user_id&select=token,open_url`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ user_id: userId }),
  }).then((r) => r.json());
}
if (!gate?.token) {
  console.error('Could not read your blocking link from Bubble.');
  process.exit(1);
}

// The block screen's address. The app saves it when it opens; until then, use Expo Go on this Mac's Wi-Fi address.
if (!gate.open_url) {
  let ip = '';
  for (const dev of ['en0', 'en1']) {
    try {
      ip = (await run('ipconfig', ['getifaddr', dev])).stdout.trim();
      if (ip) break;
    } catch {}
  }
  if (ip) {
    const openUrl = `exp://${ip}:8081/--/home/blocked-app`;
    await fetch(`${URL_}/rest/v1/focus_gate?user_id=eq.${userId}`, { method: 'PATCH', headers, body: JSON.stringify({ open_url: openUrl }) });
    console.log(`Block screen address set to ${openUrl} (Bubble updates it when you open the app).`);
  }
}
const link = `${URL_}/functions/v1/focus-gate?k=${gate.token}`;
console.log('Your private blocking link:', link);

// ---------- 2. the Shortcut ----------
const out = randomUUID().toUpperCase();
const group = randomUUID().toUpperCase();
const contents = { OutputUUID: out, Type: 'ActionOutput', OutputName: 'Contents of URL' };
const shortcut = {
  WFWorkflowMinimumClientVersion: 900,
  WFWorkflowMinimumClientVersionString: '900',
  WFWorkflowClientVersion: '2302.0.4',
  WFWorkflowIcon: { WFWorkflowIconStartColor: 4282601983, WFWorkflowIconGlyphNumber: 59511 },
  WFWorkflowImportQuestions: [],
  WFWorkflowTypes: [],
  WFWorkflowInputContentItemClasses: [],
  WFWorkflowOutputContentItemClasses: [],
  WFWorkflowHasShortcutInputVariables: false,
  WFWorkflowActions: [
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.downloadurl',
      WFWorkflowActionParameters: { UUID: out, WFURL: link, WFHTTPMethod: 'GET', ShowHeaders: false },
    },
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.conditional',
      WFWorkflowActionParameters: {
        GroupingIdentifier: group,
        WFControlFlowMode: 0,
        WFCondition: 100, // "has any value"
        WFInput: { Type: 'Variable', Variable: { Value: contents, WFSerializationType: 'WFTextTokenAttachment' } },
      },
    },
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.openurl',
      WFWorkflowActionParameters: { WFInput: { Value: contents, WFSerializationType: 'WFTextTokenAttachment' } },
    },
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.conditional',
      WFWorkflowActionParameters: { GroupingIdentifier: group, WFControlFlowMode: 2 },
    },
  ],
};

// Minimal XML plist writer (no extra packages).
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function plist(v) {
  if (Array.isArray(v)) return `<array>${v.map(plist).join('')}</array>`;
  if (typeof v === 'boolean') return v ? '<true/>' : '<false/>';
  if (typeof v === 'number') return Number.isInteger(v) ? `<integer>${v}</integer>` : `<real>${v}</real>`;
  if (v && typeof v === 'object') return `<dict>${Object.entries(v).map(([k, x]) => `<key>${esc(k)}</key>${plist(x)}`).join('')}</dict>`;
  return `<string>${esc(v)}</string>`;
}
const dir = mkdtempSync(join(tmpdir(), 'bubble-'));
const unsigned = join(dir, 'Bubble Check.unsigned.shortcut');
const signed = join(homedir(), 'Downloads', 'Bubble Check.shortcut');
writeFileSync(
  unsigned,
  `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">${plist(shortcut)}</plist>\n`,
);
await run('plutil', ['-convert', 'binary1', unsigned]);

// ---------- 3. sign and open ----------
try {
  await run('shortcuts', ['sign', '--mode', 'anyone', '--input', unsigned, '--output', signed], { timeout: 60_000 });
} catch (e) {
  console.error('Signing failed (needs internet and macOS 12+):', e.stderr || e.message);
  process.exit(1);
}
await run('open', [signed]);
console.log(`
Shortcut ready: ${signed}
→ In the window that opened, click "Add Shortcut". It syncs to your iPhone through iCloud.

Then on your iPhone:
  Shortcuts → Automation → + → App → choose Instagram, TikTok, YouTube… → Is Opened → Run Immediately
  → Next → choose "Bubble Check".

Test: start focus (Start in Bubble or the duck's button), then open Instagram.`);
