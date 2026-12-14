import { currentUser, json, fail, clean } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { psaLookup } from '@/lib/psa';
import { statusOf, GRADERS, SELLER_COLS } from '@/lib/status';

export const dynamic = 'force-dynamic';

// GET /api/submissions        buyer: every submission, with seller details
// GET /api/submissions?mine=1 anyone: their own submissions
export async function GET(req) {
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  const db = supabaseAdmin();
  const mine = new URL(req.url).searchParams.get('mine') === '1';

  if (mine || !u.buyer) {
    const { data, error } = await db
      .from('submissions')
      .select(SELLER_COLS)
      .eq('seller_id', u.id)
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error) return fail("Couldn't load your cards.", 500);
    return json({ rows: data.map((r) => ({ ...r, status: statusOf(r) })) });
  }

  const { data, error } = await db.from('submissions').select('*').order('created_at', { ascending: false }).limit(2000);
  if (error) return fail("Couldn't load submissions.", 500);
  const ids = [...new Set(data.map((r) => r.seller_id))];
  const { data: profiles } = ids.length
    ? await db.from('profiles').select('id,email,name,payout').in('id', ids)
    : { data: [] };
  const byId = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
  return json({
    rows: data.map((r) => ({ ...r, status: statusOf(r), seller: byId[r.seller_id] || { email: '' } })),
  });
}

// POST /api/submissions { items: [{ grader, cert, grade?, card_name? }] }
export async function POST(req) {
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  const body = await req.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  if (!items.length) return fail('Nothing to submit.');

  const db = supabaseAdmin();
  const { data: existing } = await db
    .from('submissions')
    .select('grader,cert')
    .eq('seller_id', u.id)
    .eq('withdrawn', false);
  const seen = new Set((existing || []).map((r) => `${r.grader}:${r.cert}`));

  const rows = [];
  let skipped = 0;
  for (const it of items) {
    const grader = GRADERS.includes(it.grader) ? it.grader : 'PSA';
    const cert = String(it.cert || '').replace(/\D/g, '');
    if (cert.length < 5 || cert.length > 12 || seen.has(`${grader}:${cert}`)) {
      skipped++;
      continue;
    }
    seen.add(`${grader}:${cert}`);
    const psa = grader === 'PSA' ? await psaLookup(cert) : null;
    rows.push({
      seller_id: u.id,
      grader,
      cert,
      grade: (psa && psa.grade) || clean(it.grade, 12) || null,
      grade_label: (psa && psa.grade_label) || null,
      card_name: (psa && psa.card_name) || clean(it.card_name, 120) || null,
      year: (psa && psa.year) || null,
      brand: (psa && psa.brand) || null,
      card_number: (psa && psa.card_number) || null,
      variety: (psa && psa.variety) || null,
    });
  }
  if (rows.length) {
    await db.from('profiles').upsert({ id: u.id, email: u.email }, { onConflict: 'id' });
    const { error } = await db.from('submissions').insert(rows);
    if (error) return fail("Couldn't submit. Try again.", 500);
  }
  return json({ added: rows.length, skipped });
}
