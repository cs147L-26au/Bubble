// duck-signal: the endpoint the physical duck calls over Wi-Fi.
//
//   POST https://<project>.supabase.co/functions/v1/duck-signal
//   Content-Type: application/json
//   {
//     "device_id": "duck-001",
//     "secret": "<printed on the duck>",
//     "battery": 87,                         // optional, 0–100
//     "firmware": "0.1.0",                   // optional
//     "signals": [                           // up to 50; send [] for a plain check-in
//       { "type": "phone_docked" },          // phone placed on the duck
//       { "type": "phone_undocked", "age_s": 30 },   // happened 30 s ago (for ducks without a clock)
//       { "type": "button", "id": "boot42-17" }      // optional id so a retry is never stored twice
//     ]
//   }
//
// Types the duck may send: phone_docked, phone_undocked, button, squeeze, heartbeat.
// Reply: { ok, paired, stored, duck: { mood, score } } so the duck can show the health with its light.
// Unpaired duck: pressing its button ("button" signal) makes it findable by the app for 2 minutes.
// Paired duck: a new button press turns focus on for 50 minutes (or off, if it was on) in focus_gate, so the phone
// blocks distracting apps and the Mac tracker turns on the Bubble Focus, even when the app is closed.
//
// The duck authenticates with its own secret, not a user login, so this function
// is deployed with JWT verification off and checks the secret itself (hash in duck_secrets, which the app can't
// read). Writes use the service role.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const DUCK_TYPES = new Set(['phone_docked', 'phone_undocked', 'button', 'squeeze', 'heartbeat']);
const MAX_SIGNALS = 50;
const MAX_AGE_S = 7 * 24 * 3600; // buffered signals older than a week are dropped
const BUTTON_FOCUS_MIN = 50;     // same as the app's DUCK_BUTTON_MINUTES

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timeOf(s: Record<string, unknown>, now: number): string | null {
  if (typeof s.at === 'string' && !Number.isNaN(Date.parse(s.at))) {
    const t = Date.parse(s.at);
    return t > now + 60_000 || now - t > MAX_AGE_S * 1000 ? null : new Date(t).toISOString();
  }
  if (typeof s.age_s === 'number' && s.age_s >= 0 && s.age_s <= MAX_AGE_S) return new Date(now - s.age_s * 1000).toISOString();
  return new Date(now).toISOString();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'Use POST.' });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { ok: false, error: 'Body must be JSON.' });
  }

  const deviceId = typeof body.device_id === 'string' ? body.device_id.trim().toLowerCase() : '';
  const secret = typeof body.secret === 'string' ? body.secret.trim() : '';
  if (!deviceId || !secret) return reply(400, { ok: false, error: 'device_id and secret are required.' });

  const [{ data: device, error: devErr }, { data: key, error: keyErr }] = await Promise.all([
    admin.from('duck_devices').select('id, user_id').eq('id', deviceId).maybeSingle(),
    admin.from('duck_secrets').select('secret_hash').eq('device_id', deviceId).maybeSingle(),
  ]);
  if (devErr || keyErr) return reply(500, { ok: false, error: 'Database error.' });
  if (!device || !key || key.secret_hash !== (await sha256Hex(secret))) return reply(401, { ok: false, error: 'Unknown duck or wrong secret.' });

  // Check-in: last seen, battery, firmware.
  const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
  if (typeof body.battery === 'number') patch.battery = Math.max(0, Math.min(100, Math.round(body.battery)));
  if (typeof body.firmware === 'string') patch.firmware = body.firmware.slice(0, 40);
  await admin.from('duck_devices').update(patch).eq('id', deviceId);

  if (!device.user_id) {
    // Not paired yet: a button press puts the duck in pairing mode for 2 minutes, so the app's
    // "Looking for your duck…" screen can find it (find_pressed_duck / claim_pressed_duck).
    const list = Array.isArray(body.signals) ? body.signals : body.type ? [body] : [];
    const pressed = list.some((x) => x && typeof x === 'object' && (x as Record<string, unknown>).type === 'button');
    if (pressed) await admin.from('duck_devices').update({ last_press_at: new Date().toISOString() }).eq('id', deviceId);
    return reply(200, { ok: true, paired: false, pairing: pressed, stored: 0, duck: null });
  }

  // Signals.
  const raw = Array.isArray(body.signals) ? body.signals : body.type ? [body] : [];
  if (raw.length > MAX_SIGNALS) return reply(413, { ok: false, error: `At most ${MAX_SIGNALS} signals per request.` });
  const now = Date.now();
  const rows = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    if (typeof s.type !== 'string' || !DUCK_TYPES.has(s.type)) continue;
    const at = timeOf(s, now);
    if (!at) continue;
    rows.push({
      client_id: typeof s.id === 'string' && s.id ? `${deviceId}:${s.id.slice(0, 60)}` : null,
      user_id: device.user_id,
      device_id: deviceId,
      source: 'duck',
      type: s.type,
      value: s.value && typeof s.value === 'object' ? s.value : {},
      occurred_at: at,
    });
  }
  let stored = 0;
  if (rows.length) {
    const { data, error } = await admin.from('duck_signals').upsert(rows, { onConflict: 'client_id', ignoreDuplicates: true }).select('id, type, occurred_at');
    if (error) return reply(500, { ok: false, error: 'Could not store signals.' });
    stored = data?.length ?? 0;
    // A fresh button press (not a retry, not from the buffer) toggles focus.
    const press = (data ?? []).some((r) => r.type === 'button' && now - Date.parse(r.occurred_at) < 2 * 60_000);
    if (press) {
      const { data: g } = await admin.from('focus_gate').select('focus_until').eq('user_id', device.user_id).maybeSingle();
      const on = !!g?.focus_until && Date.parse(g.focus_until) > now;
      const t = new Date(now).toISOString();
      await admin.from('focus_gate').upsert(
        on
          ? { user_id: device.user_id, focus_started_at: null, focus_until: null, changed_by: 'duck', updated_at: t }
          : { user_id: device.user_id, focus_started_at: t, focus_until: new Date(now + BUTTON_FOCUS_MIN * 60_000).toISOString(), unlocked_until: null, changed_by: 'duck', updated_at: t },
        { onConflict: 'user_id' },
      );
    }
  }

  // Latest health, for the duck's light.
  const { data: h } = await admin.from('health_days').select('mood, score, day').eq('user_id', device.user_id).order('day', { ascending: false }).limit(1).maybeSingle();
  const { data: gate } = await admin.from('focus_gate').select('focus_until').eq('user_id', device.user_id).maybeSingle();
  const focusing = !!gate?.focus_until && Date.parse(gate.focus_until) > Date.now();
  return reply(200, { ok: true, paired: true, stored, focusing, duck: h ? { mood: h.mood, score: h.score } : null });
});
