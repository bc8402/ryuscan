import { currentUser, json, fail } from '@/lib/auth';
import { psaLookup } from '@/lib/psa';

export const dynamic = 'force-dynamic';

// GET /api/cert?cert=12345678&grader=PSA → card details for a scanned slab.
export async function GET(req) {
  const u = await currentUser();
  if (!u) return fail('Sign in first.', 401);
  const { searchParams } = new URL(req.url);
  const cert = (searchParams.get('cert') || '').replace(/\D/g, '');
  const grader = searchParams.get('grader') || 'PSA';
  if (cert.length < 5 || cert.length > 12) return fail('That cert number looks wrong.');
  if (grader !== 'PSA') return json({ found: false });
  const data = await psaLookup(cert);
  return json(data ? { found: true, ...data } : { found: false });
}
