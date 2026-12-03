// delete-account: permanently deletes the signed-in user (Settings · Account · Delete account).
// Called by the app with the user's own login token (JWT verification on). Deleting the auth user
// removes every row that belongs to them (profiles, settings, ducks, sessions, health_days,
// duck_signals: all "on delete cascade") and unpairs their duck (duck_devices.user_id → null).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'Use POST.' });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return reply(401, { ok: false, error: 'Sign in first.' });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { ok: false, error: 'Your session expired. Log in again.' });
  const { error: delError } = await admin.auth.admin.deleteUser(data.user.id);
  if (delError) return reply(500, { ok: false, error: 'Could not delete the account. Try again.' });
  return reply(200, { ok: true });
});
