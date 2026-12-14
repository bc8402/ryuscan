'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import CardTile from '@/components/CardTile';
import Detail from '@/components/Detail';
import { api, money, toCents, day } from '@/lib/client';
import { supabaseBrowser } from '@/lib/supabase/client';

const TABS = [
  ['new', 'Needs offer', ['new']],
  ['offered', 'Offer sent', ['offered']],
  ['ship', 'To receive', ['accepted', 'shipped']],
  ['pay', 'To pay', ['received']],
  ['paid', 'Paid', ['paid']],
  ['closed', 'Closed', ['declined', 'passed', 'withdrawn']],
  ['all', 'All', null],
];
const sellerName = (r) => (r.seller && (r.seller.name || r.seller.email)) || 'Seller';

export default function Buyer() {
  const [me, setMe] = useState(null);
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState('new');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [cfg, setCfg] = useState({ shop_name: '', buying_note: '', ship_note: '' });
  const [cmsg, setCmsg] = useState('');

  const load = useCallback(() => api('/api/submissions').then((d) => setRows(d.rows)).catch(() => {}), []);
  useEffect(() => {
    api('/api/me').then((d) => {
      if (!d.user) return (window.location.href = '/login');
      if (!d.buyer) return (window.location.href = '/scan');
      setMe(d);
      setCfg({ shop_name: d.settings.shop_name || '', buying_note: d.settings.buying_note || '', ship_note: d.settings.ship_note || '' });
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

  const all = rows || [];
  const sum = (sts) => all.filter((r) => sts.includes(r.status)).reduce((t, r) => t + (r.offer_cents || 0), 0);
  const shown = useMemo(() => {
    const sts = TABS.find((x) => x[0] === tab)[2];
    const qq = q.trim().toLowerCase();
    return all.filter(
      (r) =>
        (!sts || sts.includes(r.status)) &&
        (!qq || [r.card_name, r.brand, r.year, r.cert, r.grader, r.grade, sellerName(r)].join(' ').toLowerCase().includes(qq))
    );
  }, [all, tab, q]);
  const row = openId && all.find((r) => r.id === openId);

  async function saveCfg(e) {
    e.preventDefault();
    setCmsg('');
    try {
      await api('/api/settings', { method: 'PUT', body: cfg });
      setCmsg('Saved');
    } catch (x) {
      setCmsg(x.message);
    }
  }

  return (
    <main className="lt">
      <section className="hero band">
        <div className="wrap">
          <div className="bar">
            <span className="brand">{cfg.shop_name || 'RyuScan'}</span>
            <Link href="/scan" className="btn lite">
              Open scanner
            </Link>
          </div>
          <h1>Buying inbox</h1>
          <div className="stats">
            <div className="stat">
              <b>{all.filter((r) => r.status === 'new').length}</b>
              <span>Need an offer</span>
            </div>
            <div className="stat">
              <b>{money(sum(['offered']))}</b>
              <span>Offers out ({all.filter((r) => r.status === 'offered').length})</span>
            </div>
            <div className="stat">
              <b>{money(sum(['accepted', 'shipped', 'received']))}</b>
              <span>Owed to sellers</span>
            </div>
            <div className="stat">
              <b>{money(sum(['paid']))}</b>
              <span>Paid out</span>
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="tools">
            <div className="tabs">
              {TABS.map(([k, t, sts]) => (
                <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
                  {t}
                  <i>{sts ? all.filter((r) => sts.includes(r.status)).length : all.length}</i>
                </button>
              ))}
            </div>
            <input type="search" className="q" placeholder="Search card, cert, seller" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {rows === null ? (
            <p className="mut">Loading…</p>
          ) : shown.length ? (
            <div className="grid">
              {shown.map((r) => (
                <CardTile
                  key={r.id}
                  row={r}
                  side={0}
                  extra={`${sellerName(r)} · ${day(r.created_at)}${r.comp_cents ? ' · comp ' + money(r.comp_cents) : ''}`}
                  onOpen={(x) => setOpenId(x.id)}
                />
              ))}
            </div>
          ) : (
            <div className="empty">
              <b>{all.length ? 'Nothing here' : 'No submissions yet'}</b>
              <span className="mut">
                {all.length ? 'Try another tab or clear the search.' : 'Send sellers the link to this site. They sign in with their email and start scanning.'}
              </span>
            </div>
          )}

          <details className="set">
            <summary>Shop settings</summary>
            <form className="f2" onSubmit={saveCfg} style={{ marginTop: 14 }}>
              <label>
                Shop name
                <input maxLength={60} value={cfg.shop_name} onChange={(e) => setCfg({ ...cfg, shop_name: e.target.value })} placeholder="RyuScan" />
              </label>
              <label>
                What you're buying now
                <input maxLength={200} value={cfg.buying_note} onChange={(e) => setCfg({ ...cfg, buying_note: e.target.value })} placeholder="PSA 9–10 modern chase cards" />
              </label>
              <label className="full">
                Shipping instructions sellers see after accepting
                <textarea maxLength={600} value={cfg.ship_note} onChange={(e) => setCfg({ ...cfg, ship_note: e.target.value })} placeholder="Where to ship, how to pack, whether to insure" />
              </label>
              <div className="full btns">
                <button className="btn">Save settings</button>
                <span className="mut small">{cmsg}</span>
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
            </form>
            {me ? <p className="mut small">Signed in as {me.user.email}</p> : null}
          </details>
        </div>
      </section>

      {row ? (
        <Detail
          row={row}
          side={0}
          onClose={() => setOpenId(null)}
          facts={[
            ['Seller', sellerName(row)],
            ['Email', row.seller && row.seller.email],
            ['Pays via', (row.seller && row.seller.payout) || 'Not given yet'],
          ]}
        >
          <BuyerActions key={row.id + row.status} row={row} onDone={load} />
          <PriceCheck key={row.id} row={row} onDone={load} />
        </Detail>
      ) : null}
    </main>
  );
}

function useAction(row, onDone) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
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
  return { busy, err, go, setErr };
}

function BuyerActions({ row, onDone }) {
  const { busy, err, go, setErr } = useAction(row, onDone);
  const [amount, setAmount] = useState(row.offer_cents ? (row.offer_cents / 100).toFixed(2) : '');
  const [note, setNote] = useState(row.offer_note || '');
  const [paidNote, setPaidNote] = useState('');
  const pay = (row.seller && row.seller.payout) || 'their preferred method (not given yet)';
  const amt = <div className="bigamt">{money(row.offer_cents)}</div>;

  const offerForm = (label) => (
    <>
      <label>
        Your offer (USD)
        <input inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label>
        Note to seller (optional)
        <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="btns">
        <button
          className="btn b"
          disabled={busy}
          onClick={() => {
            const c = toCents(amount);
            if (!c) return setErr('Enter an amount above $0.');
            go('offer', { cents: c, note });
          }}
        >
          {label}
        </button>
        <button className="btn g" disabled={busy} onClick={() => go('pass')}>
          Pass on this card
        </button>
      </div>
    </>
  );

  let body;
  switch (row.status) {
    case 'new':
      body = offerForm('Send offer');
      break;
    case 'offered':
      body = (
        <>
          <span className="mut small">Offer sent {day(row.offer_at)}. You can change it until the seller answers.</span>
          {offerForm('Update offer')}
        </>
      );
      break;
    case 'declined':
      body = (
        <>
          <p>The seller declined {money(row.offer_cents)}.</p>
          {offerForm('Send new offer')}
        </>
      );
      break;
    case 'passed':
      body = (
        <>
          <p>You passed on this card.</p>
          <div className="btns">
            <button className="btn g" disabled={busy} onClick={() => go('unpass')}>
              Undo
            </button>
          </div>
        </>
      );
      break;
    case 'accepted':
    case 'shipped':
      body = (
        <>
          {amt}
          <p>
            {row.status === 'accepted'
              ? `Accepted ${day(row.response_at)}. Waiting for the seller to ship.`
              : `Shipped ${day(row.shipped_at)}${row.ship_carrier ? ' via ' + row.ship_carrier : ''}${row.ship_tracking ? ' · tracking ' + row.ship_tracking : ''}`}
          </p>
          <div className="btns">
            <button className="btn" disabled={busy} onClick={() => go('received')}>
              Mark received
            </button>
          </div>
        </>
      );
      break;
    case 'received':
      body = (
        <>
          {amt}
          <p>
            Received {day(row.received_at)}. Pay the seller via <b>{pay}</b>, then record it.
          </p>
          <label>
            Payment note
            <input maxLength={120} value={paidNote} onChange={(e) => setPaidNote(e.target.value)} placeholder="Venmo, Dec 14" />
          </label>
          <div className="btns">
            <button className="btn b" disabled={busy} onClick={() => go('paid', { note: paidNote })}>
              Mark paid
            </button>
            <button className="btn g" disabled={busy} onClick={() => go('unreceived')}>
              Undo received
            </button>
          </div>
        </>
      );
      break;
    case 'paid':
      body = (
        <>
          {amt}
          <p>
            Paid {day(row.paid_at)}
            {row.paid_note ? ' · ' + row.paid_note : ''}
          </p>
          <div className="btns">
            <button className="btn g" disabled={busy} onClick={() => go('unpaid')}>
              Undo paid
            </button>
          </div>
        </>
      );
      break;
    default:
      body = <p>The seller withdrew this card.</p>;
  }
  return (
    <div className="act">
      {body}
      {err ? <p className="err">{err}</p> : null}
    </div>
  );
}

function PriceCheck({ row, onDone }) {
  const { busy, err, go } = useAction(row, onDone);
  const [comp, setComp] = useState(row.comp_cents ? (row.comp_cents / 100).toFixed(2) : '');
  const [note, setNote] = useState(row.comp_note || '');
  const search = [row.year, row.brand, row.card_name, row.card_number && '#' + row.card_number, row.grader, row.grade].filter(Boolean).join(' ');
  const links = [];
  if (row.grader === 'PSA') links.push(['PSA cert page', 'https://www.psacard.com/cert/' + encodeURIComponent(row.cert)]);
  if (row.card_name) links.push(['eBay sold listings', 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(search) + '&LH_Sold=1&LH_Complete=1']);
  links.push(['Open Card Ladder', 'https://app.cardladder.com/']);
  const [copied, setCopied] = useState(false);
  return (
    <div className="act">
      <h3>
        Price check <span className="mut small">· only you see this</span>
      </h3>
      <div className="btns">
        {links.map(([t, u]) => (
          <a key={t} className="btn g" href={u} target="_blank" rel="noopener noreferrer">
            {t}
          </a>
        ))}
        <button
          className="btn g"
          onClick={() => navigator.clipboard.writeText(row.card_name ? search : row.cert).then(() => setCopied(true), () => {})}
        >
          {copied ? 'Copied' : row.card_name ? 'Copy search' : 'Copy cert'}
        </button>
      </div>
      <div className="f2">
        <label>
          Your comp (USD)
          <input inputMode="decimal" placeholder="0.00" value={comp} onChange={(e) => setComp(e.target.value)} />
        </label>
        <label>
          Private note
          <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="CL value, last 3 sales" />
        </label>
      </div>
      <div className="btns">
        <button className="btn" disabled={busy} onClick={() => go('comp', { cents: toCents(comp), note })}>
          Save comp
        </button>
      </div>
      {err ? <p className="err">{err}</p> : null}
    </div>
  );
}
