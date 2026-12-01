// focus-gate: the iPhone Shortcut's question "should Bubble block this app right now?"
//
// The Shortcut (Automation: "When Instagram is opened" → Get contents of URL → If it has any value → Open URLs)
// calls GET /functions/v1/focus-gate?k=<private token>&app=instagram
//   • focusing (app or duck button) and not unlocked → replies with the link to Bubble's block screen
//   • otherwise → replies with nothing, so the Shortcut does nothing and the app just opens
// Like One Sec, this is how Bubble steps in without Apple's Screen Time entitlement. Deployed with JWT
// verification off: the token (from Settings → Block apps on this iPhone) identifies the user.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const text = (s: string) => new Response(s, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const token = (u.searchParams.get('k') ?? '').trim().toLowerCase();
  const app = (u.searchParams.get('app') ?? '').trim().toLowerCase().slice(0, 40);
  if (!/^[a-f0-9]{24}$/.test(token)) return text('');

  const { data: g } = await admin
    .from('focus_gate')
    .select('user_id, open_url, blocked_apps, blocking_enabled, focus_until, unlocked_until')
    .eq('token', token)
    .maybeSingle();
  if (!g || !g.open_url || !g.blocking_enabled) return text('');
  const now = Date.now();
  if (!g.focus_until || Date.parse(g.focus_until) <= now) return text('');
  if (g.unlocked_until && Date.parse(g.unlocked_until) > now) return text('');
  if (app && g.blocked_apps?.length && !g.blocked_apps.includes(app)) return text('');

  const sep = g.open_url.includes('?') ? '&' : '?';
  return text(`${g.open_url}${sep}source=shortcut${app ? `&app=${encodeURIComponent(app)}` : ''}`);
});
