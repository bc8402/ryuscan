import { currentUser, json } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const u = await currentUser();
  if (!u) return json({ user: null });
  const db = supabaseAdmin();
  // Make sure the profile row exists and has the current email.
  await db.from('profiles').upsert({ id: u.id, email: u.email }, { onConflict: 'id' });
  const [{ data: profile }, { data: settings }] = await Promise.all([
    db.from('profiles').select('name,payout').eq('id', u.id).maybeSingle(),
    db.from('settings').select('shop_name,buying_note,ship_note').eq('id', 1).maybeSingle(),
  ]);
  return json({ user: { email: u.email }, buyer: u.buyer, profile: profile || {}, settings: settings || {} });
}
