import { currentUser, json, fail, clean } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { statusOf, SELLER_COLS } from '@/lib/status';

const toCents = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 1e9 ? Math.round(n) : null;
};

// PATCH /api/submissions/:id { action, ...fields }
export async function PATCH(req, { params }) {
  const { id } = await params;
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  const db = supabaseAdmin();
  const { data: row } = await db.from('submissions').select('*').eq('id', id).maybeSingle();
  if (!row) return fail('Card not found.', 404);

  const b = await req.json().catch(() => ({}));
  const st = statusOf(row);
  const isSeller = row.seller_id === u.id;
  const now = new Date().toISOString();
  let patch = null;

  const buyerOnly = () => u.buyer || fail('Only the buyer can do that.', 403);
  const sellerOnly = () => isSeller || fail('Only the seller can do that.', 403);
  const need = (...ok) => ok.includes(st) || fail('This card has moved on. Refresh and try again.', 409);

  let check;
  switch (b.action) {
    case 'offer': {
      if ((check = buyerOnly()) !== true || (check = need('new', 'offered', 'declined')) !== true) return check;
      const c = toCents(b.cents);
      if (!c) return fail('Enter an amount above $0.');
      patch = { offer_cents: c, offer_note: clean(b.note, 200), offer_at: now, passed: false };
      break;
    }
    case 'pass':
      if ((check = buyerOnly()) !== true || (check = need('new', 'offered', 'declined')) !== true) return check;
      patch = { passed: true };
      break;
    case 'unpass':
      if ((check = buyerOnly()) !== true || (check = need('passed')) !== true) return check;
      patch = { passed: false };
      break;
    case 'received':
      if ((check = buyerOnly()) !== true || (check = need('accepted', 'shipped')) !== true) return check;
      patch = { received_at: now };
      break;
    case 'unreceived':
      if ((check = buyerOnly()) !== true || (check = need('received')) !== true) return check;
      patch = { received_at: null };
      break;
    case 'paid':
      if ((check = buyerOnly()) !== true || (check = need('received')) !== true) return check;
      patch = { paid_at: now, paid_note: clean(b.note, 120) };
      break;
    case 'unpaid':
      if ((check = buyerOnly()) !== true || (check = need('paid')) !== true) return check;
      patch = { paid_at: null };
      break;
    case 'comp':
      if ((check = buyerOnly()) !== true) return check;
      patch = { comp_cents: b.cents == null || b.cents === '' ? null : toCents(b.cents), comp_note: clean(b.note, 200) };
      break;
    case 'accept':
    case 'decline':
      if ((check = sellerOnly()) !== true || (check = need('offered')) !== true) return check;
      patch = { response: b.action === 'accept' ? 'accepted' : 'declined', response_offer_at: row.offer_at, response_at: now };
      break;
    case 'ship':
      if ((check = sellerOnly()) !== true || (check = need('accepted')) !== true) return check;
      patch = { ship_carrier: clean(b.carrier, 40), ship_tracking: clean(b.tracking, 60), shipped_at: now };
      break;
    case 'withdraw':
      if ((check = sellerOnly()) !== true || (check = need('new')) !== true) return check;
      patch = { withdrawn: true };
      break;
    default:
      return fail('Unknown action.');
  }

  const cols = u.buyer ? '*' : SELLER_COLS;
  const { data, error } = await db.from('submissions').update(patch).eq('id', id).select(cols).single();
  if (error) return fail("Couldn't save. Try again.", 500);
  return json({ row: { ...data, status: statusOf(data) } });
}
