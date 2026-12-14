import 'server-only';
import { supabaseAdmin } from './supabase/admin';

// Look up a PSA cert. Results are cached in the database so the same cert
// never uses up more than one of PSA's daily API calls.
export async function psaLookup(cert) {
  const db = supabaseAdmin();
  const { data: cached } = await db.from('psa_cache').select('data').eq('cert', cert).maybeSingle();
  if (cached) return cached.data;

  const token = process.env.PSA_API_TOKEN;
  if (!token) return null;

  let body;
  try {
    const res = await fetch(`https://api.psacard.com/publicapi/cert/GetByCertNumber/${encodeURIComponent(cert)}`, {
      headers: { authorization: `bearer ${token}`, accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    body = await res.json();
  } catch {
    return null;
  }

  const p = body && body.PSACert;
  if (!p) return null;
  const gradeLabel = String(p.CardGrade || p.GradeDescription || '').trim();
  const num = gradeLabel.match(/(\d+(?:\.\d)?)\s*$/);
  const data = {
    card_name: p.Subject || null,
    year: p.Year ? String(p.Year) : null,
    brand: p.Brand || null,
    card_number: p.CardNumber ? String(p.CardNumber) : null,
    variety: p.Variety || null,
    grade: num ? num[1] : gradeLabel || null,
    grade_label: gradeLabel || null,
  };
  await db.from('psa_cache').upsert({ cert, data });
  return data;
}
