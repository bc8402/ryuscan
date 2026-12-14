import 'server-only';
import { supabaseServer } from './supabase/server';

export function isBuyerEmail(email) {
  const list = (process.env.BUYER_EMAILS || '')
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return !!email && list.includes(email.toLowerCase());
}

// The signed-in user, or null. getUser() checks the token with Supabase.
export async function currentUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data && data.user;
  if (!user) return null;
  return { id: user.id, email: user.email || '', buyer: isBuyerEmail(user.email) };
}

export const json = (data, status = 200) => Response.json(data, { status });
export const fail = (error, status = 400) => Response.json({ error }, { status });

export const clean = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
