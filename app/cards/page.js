'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import CardTile from '@/components/CardTile';
import Detail from '@/components/Detail';
import { api, money, day } from '@/lib/client';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function Cards() {
  const [me, setMe] = useState(null);
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [prof, setProf] = useState({ name: '', payout: '' });
  const [pmsg, setPmsg] = useState('');

  const load = useCallback(() => api('/api/submissions?mine=1').then((d) => setRows(d.rows)).catch(() => {}), []);
  useEffect(() => {
    api('/api/me').then((d) => {
      if (!d.user) return (window.location.href = '/login');
      setMe(d);
      setProf({ name: d.profile.name || '', payout: d.profile.payout || '' });
    });
    load();
    const t = setInterval(load, 30000);
    const f = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', f);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', f);
    };
  }, [load]);

  async function saveProf(e) {
    e.preventDefault();
    setPmsg('');
    try {
      await api('/api/profile', { method: 'PUT', body: prof });
      setPmsg('Saved');
    } catch (x) {
      setPmsg(x.message);
    }
  }

  const list = rows || [];
  const sum = (st) => list.filter((r) => st.includes(r.status)).reduce((t, r) => t + (r.offer_cents || 0), 0);
  const ready = list.filter((r) => r.status === 'offered');
  const row = openId && list.find((r) => r.id === openId);

  return (
    <main className="dk page">
      <header className="ph">
        <Link href="/scan" className="btn g">
          ← Scan more
        </Link>
        <h1>Your cards</h1>
        <div className="tot">
          <div>
            <span>Open offers</span>
            <b>{money(sum(['offered']))}</b>
          </div>
          <div>
            <span>Owed to you</span>
            <b>{money(sum(['accepted', 'shipped', 'received']))}</b>
          </div>
          <div>
            <span>Paid</span>
            <b className="acc">{money(sum(['paid']))}</b>
          </div>
        </div>
      </header>

      {me && me.settings && me.settings.buying_note ? <p className="mut">Buying now: {me.settings.buying_note}</p> : null}
      {ready.length ? (
        <p className="banner">
          {ready.length} offer{ready.length > 1 ? 's are' : ' is'} waiting for your answer. Tap a card to accept or decline.
        </p>
      ) : null}

      {rows === null ? (
        <p className="mut">Loading…</p>
      ) : list.length ? (
        <div className="grid">
          {list.map((r) => (
            <CardTile key={r.id} row={r} side={1} onOpen={(x) => setOpenId(x.id)} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <b>No slabs submitted yet</b>
          <span className="mut">Scan a slab's barcode, then submit it for an offer.</span>
          <Link href="/scan" className="btn r">
            Open the scanner
          </Link>
        </div>
      )}

      <form className="prof f2" id="details" onSubmit={saveProf}>
        <h2 className="full">Your details</h2>
        <label>
          Name the buyer sees
          <input maxLength={60} value={prof.name} onChange={(e) => setProf({ ...prof, name: e.target.value })} placeholder="Your name or shop name" />
        </label>
        <label>
          How you want to be paid
          <input maxLength={80} value={prof.payout} onChange={(e) => setProf({ ...prof, payout: e.target.value })} placeholder="PayPal email, Venmo or Zelle handle" />
        </label>
        <p className="full mut small" style={{ margin: 0 }}>
          Never enter bank account or card numbers here.
        </p>
        <div className="full btns">
          <button className="btn">Save details</button>
          <span className="mut small">{pmsg}</span>
          <button
            type="button"
            className="btn g"
            style={{ marginLeft: 'auto' }}
            onClick={async () => {
              await supabaseBrowser().auth.signOut();
              window.location.href = '/login';
            }}
          >
            Sign out
          </button>
        </div>
        {me ? <p className="full mut small">Signed in as {me.user.email}</p> : null}
      </form>

      {row ? (
        <Detail row={row} side={1} onClose={() => setOpenId(null)}>
          <SellerActions key={row.id + row.status} row={row} shipNote={me && me.settings && me.settings.ship_note} payout={prof.payout} onDone={load} />
        </Detail>
      ) : null}
    </main>
  );
}

function SellerActions({ row, shipNote, payout, onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  async function go(action, extra = {}) {
    setBusy(true);
    setErr('');
    try {
      await api('/api/submissions/' + row.id, { method: 'PATCH', body: { action, ...extra } });
      await onDone();
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }
  const amt = <div className="bigamt">{money(row.offer_cents)}</div>;
  let body;
  switch (row.status) {
    case 'new':
      body = (
        <>
          <p>Waiting for an offer. It will show here.</p>
          <div className="btns">
            <button className="btn g" disabled={busy} onClick={() => go('withdraw')}>
              Withdraw
            </button>
          </div>
        </>
      );
      break;
    case 'offered':
      body = (
        <>
          <span className="mut small">Offer · {day(row.offer_at)}</span>
          {amt}
          {row.offer_note ? <p>{row.offer_note}</p> : null}
          <div className="btns">
            <button className="btn b" disabled={busy} onClick={() => go('accept')}>
              Accept offer
            </button>
            <button className="btn g" disabled={busy} onClick={() => go('decline')}>
              Decline
            </button>
          </div>
        </>
      );
      break;
    case 'accepted':
      body = (
        <>
          {amt}
          <p>You accepted. Ship the slab, or hand it over in person and skip tracking.</p>
          {shipNote ? <p className="note2">{shipNote}</p> : null}
          <div className="f2">
            <label>
              Carrier
              <input maxLength={40} value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="USPS" />
            </label>
            <label>
              Tracking number
              <input maxLength={60} value={tracking} onChange={(e) => setTracking(e.target.value)} />
            </label>
          </div>
          <div className="btns">
            <button className="btn b" disabled={busy} onClick={() => go('ship', { carrier, tracking })}>
              I've shipped it
            </button>
          </div>
        </>
      );
      break;
    case 'shipped':
      body = (
        <>
          {amt}
          <p>
            Shipped {day(row.shipped_at)}
            {row.ship_tracking ? ` · tracking ${row.ship_tracking}` : ''}. Waiting for the buyer to receive it.
          </p>
        </>
      );
      break;
    case 'received':
      body = (
        <>
          {amt}
          <p>
            Received {day(row.received_at)}. Payment is on the way to {payout || 'your payout method. Add one under Your details'}.
          </p>
        </>
      );
      break;
    case 'paid':
      body = (
        <>
          {amt}
          <p>
            Paid {day(row.paid_at)}
            {row.paid_note ? ` · ${row.paid_note}` : ''}
          </p>
        </>
      );
      break;
    case 'declined':
      body = <p>You declined {money(row.offer_cents)}. If the buyer sends a new offer, it will show here.</p>;
      break;
    case 'passed':
      body = <p>The buyer isn't buying this one right now.</p>;
      break;
    default:
      body = <p>You withdrew this slab.</p>;
  }
  return (
    <div className="act">
      {body}
      {err ? <p className="err">{err}</p> : null}
    </div>
  );
}
