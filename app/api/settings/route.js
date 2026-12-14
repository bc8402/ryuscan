import { currentUser, json, fail, clean } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function PUT(req) {
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  if (!u.buyer) return fail('Only the buyer can change shop settings.', 403);
  const b = await req.json().catch(() => ({}));
  const row = {
    id: 1,
    shop_name: clean(b.shop_name, 60),
    buying_note: clean(b.buying_note, 200),
    ship_note: clean(b.ship_note, 600),
  };
  const { error } = await supabaseAdmin().from('settings').upsert(row, { onConflict: 'id' });
  if (error) return fail("Couldn't save settings.", 500);
  return json({ ok: true });
}
