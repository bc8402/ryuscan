import { currentUser, json, fail, clean } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function PUT(req) {
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  const body = await req.json().catch(() => ({}));
  const row = { id: u.id, email: u.email, name: clean(body.name, 60), payout: clean(body.payout, 80) };
  const { error } = await supabaseAdmin().from('profiles').upsert(row, { onConflict: 'id' });
  if (error) return fail("Couldn't save your details.", 500);
  return json({ ok: true });
}
