#!/usr/bin/env node
// Pretend to be the physical duck. Sends signals to the duck-signal Edge Function exactly like the firmware.
//
//   node scripts/duck-sim.mjs dock        phone placed on the duck
//   node scripts/duck-sim.mjs undock      phone picked up
//   node scripts/duck-sim.mjs button      press the duck's button (starts / ends a focus session in the app)
//   node scripts/duck-sim.mjs squeeze
//   node scripts/duck-sim.mjs heartbeat   check in (battery 87%)
//   node scripts/duck-sim.mjs night [h]   a night's sleep: docked h hours ago (default 7.5), picked up now
//   node scripts/duck-sim.mjs break [m]   a screen break: docked m minutes ago (default 15), picked up now
//
// Reads EXPO_PUBLIC_SUPABASE_URL, DUCK_ID and DUCK_SECRET from .env (or the environment).
import { readFileSync } from 'node:fs';

const env = { ...process.env };
try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
} catch {}
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const id = env.DUCK_ID;
const secret = env.DUCK_SECRET;
if (!url || !id || !secret) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL, DUCK_ID and DUCK_SECRET in .env');
  process.exit(1);
}

const [cmd = 'heartbeat', arg] = process.argv.slice(2);
const tag = () => `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const one = (type, age_s = 0) => ({ type, age_s, id: tag() });
const signals = {
  dock: [one('phone_docked')],
  undock: [one('phone_undocked')],
  button: [one('button')],
  squeeze: [one('squeeze')],
  heartbeat: [],
  night: [one('phone_docked', Math.round(Number(arg ?? 7.5) * 3600)), one('phone_undocked')],
  break: [one('phone_docked', Math.round(Number(arg ?? 15) * 60)), one('phone_undocked')],
}[cmd];
if (!signals) {
  console.error(`Unknown command "${cmd}". Try: dock, undock, button, squeeze, heartbeat, night, break`);
  process.exit(1);
}

const res = await fetch(`${url}/functions/v1/duck-signal`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ device_id: id, secret, battery: 87, firmware: 'sim', signals }),
});
console.log(res.status, await res.text());
