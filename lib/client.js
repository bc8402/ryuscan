'use client';

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

export const money = (c) =>
  '$' + ((c || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const toCents = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
};

export const day = (t) =>
  t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';

export const cardTitle = (r) =>
  r.card_name ? [r.year, r.card_name].filter(Boolean).join(' ') : `${r.grader || 'Graded'} cert ${r.cert}`;

export const cardSub = (r) => [r.brand, r.card_number && '#' + r.card_number, r.variety].filter(Boolean).join(' · ');
