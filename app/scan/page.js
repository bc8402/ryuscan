'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, money } from '@/lib/client';
import { parseCert, GRADERS } from '@/lib/status';

const FORMATS = ['QR_CODE', 'CODE_128', 'CODE_39', 'CODE_93', 'ITF', 'DATA_MATRIX'];

export default function Scan() {
  const videoRef = useRef(null);
  const [me, setMe] = useState(null);
  const [rows, setRows] = useState([]);
  const [batch, setBatch] = useState([]);
  const [paused, setPaused] = useState(false);
  const [cam, setCam] = useState('starting'); // starting | on | denied | error
  const [manual, setManual] = useState(false);
  const [grader, setGrader] = useState('PSA');
  const [typed, setTyped] = useState('');
  const [toast, setToast] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const batchRef = useRef(batch);
  const rowsRef = useRef(rows);
  const graderRef = useRef(grader);
  const pausedRef = useRef(paused);
  const last = useRef({ text: '', t: 0 });
  batchRef.current = batch;
  rowsRef.current = rows;
  graderRef.current = grader;
  pausedRef.current = paused;

  const say = useCallback((text, ok = true) => {
    setToast({ text, ok, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const loadRows = useCallback(() => api('/api/submissions?mine=1').then((d) => setRows(d.rows)).catch(() => {}), []);
  useEffect(() => {
    api('/api/me').then((d) => {
      if (!d.user) window.location.href = '/login';
      else setMe(d);
    });
    loadRows();
  }, [loadRows]);

  const lookup = useCallback(async (k, cert, g) => {
    if (g !== 'PSA') {
      setBatch((b) => b.map((x) => (x.k === k ? { ...x, state: 'none' } : x)));
      return;
    }
    try {
      const d = await api(`/api/cert?cert=${cert}&grader=PSA`);
      setBatch((b) => b.map((x) => (x.k === k ? { ...x, ...(d.found ? d : {}), state: d.found ? 'found' : 'none' } : x)));
    } catch {
      setBatch((b) => b.map((x) => (x.k === k ? { ...x, state: 'none' } : x)));
    }
  }, []);

  const addCert = useCallback(
    (raw, forced) => {
      const p = parseCert(raw);
      if (!p) return say("That code isn't a cert number.", false);
      const g = p.psa ? 'PSA' : forced || graderRef.current;
      if (batchRef.current.some((x) => x.cert === p.cert && x.grader === g)) return say(`${g} ${p.cert} is already scanned.`, false);
      if (rowsRef.current.some((r) => r.cert === p.cert && r.grader === g && !r.withdrawn))
        return say(`You already submitted ${g} ${p.cert}.`, false);
      const k = `${g}-${p.cert}-${Date.now()}`;
      setBatch((b) => [{ k, grader: g, cert: p.cert, state: 'looking' }, ...b]);
      if (navigator.vibrate) navigator.vibrate(40);
      say(`Added ${g} ${p.cert}`);
      lookup(k, p.cert, g);
    },
    [lookup, say]
  );

  // Live camera scanning.
  useEffect(() => {
    if (paused) return;
    let controls = null;
    let stopped = false;
    setCam('starting');
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
        const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS.map((f) => BarcodeFormat[f]));
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120, delayBetweenScanSuccess: 600 });
        const c = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } },
          videoRef.current,
          (result) => {
            if (!result || pausedRef.current) return;
            const text = result.getText();
            const now = Date.now();
            if (last.current.text === text && now - last.current.t < 4000) return;
            last.current = { text, t: now };
            addCert(text);
          }
        );
        if (stopped) c.stop();
        else {
          controls = c;
          setCam('on');
        }
      } catch (e) {
        if (stopped) return;
        setCam(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'error');
      }
    })();
    return () => {
      stopped = true;
      if (controls) controls.stop();
    };
  }, [paused, addCert]);

  // Handheld Bluetooth/USB scanners type the code and press Enter.
  useEffect(() => {
    let buf = '';
    let t = 0;
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const now = Date.now();
      if (now - t > 200) buf = '';
      t = now;
      if (e.key === 'Enter') {
        if (buf.length >= 5) addCert(buf);
        buf = '';
      } else if (e.key.length === 1) buf += e.key;
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [addCert]);

  function addTyped(e) {
    e.preventDefault();
    if (!typed.trim()) return;
    addCert(typed, grader);
    setTyped('');
  }

  async function submit() {
    if (!batch.length || busy) return;
    setBusy(true);
    try {
      const d = await api('/api/submissions', {
        method: 'POST',
        body: { items: batch.map((x) => ({ grader: x.grader, cert: x.cert, grade: x.grade || '', card_name: x.card_name || '' })) },
      });
      setBatch([]);
      say(`Submitted ${d.added} slab${d.added === 1 ? '' : 's'} for offers${d.skipped ? ` · ${d.skipped} skipped` : ''}`);
      loadRows();
    } catch (e) {
      say(e.message, false);
    }
    setBusy(false);
  }

  const sum = (st) => rows.filter((r) => r.status === st).reduce((t, r) => t + (r.offer_cents || 0), 0);
  const offersReady = rows.filter((r) => r.status === 'offered').length;
  const shop = (me && me.settings && me.settings.shop_name) || 'RyuScan';

  return (
    <main className="dk scanner">
      <video ref={videoRef} className="feed" playsInline muted autoPlay />
      <div className="shade" />

      <div className="sbar">
        <div className="pill brandp">
          <SlabMark />
          <span>{shop}</span>
        </div>
        <div className="pill icons">
          <button onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Resume scanning' : 'Pause scanning'}>
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
          <Link href="/cards" aria-label="Your cards" className="ib">
            <ListIcon />
            {offersReady ? <i className="dot">{offersReady}</i> : null}
          </Link>
          <Link href="/cards#details" aria-label="Your details" className="ib">
            <PersonIcon />
          </Link>
        </div>
      </div>

      <div className="vf" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="vhint" role="status">
        {paused
          ? 'Scanning paused'
          : cam === 'denied'
          ? 'Camera is blocked. Allow camera access for this site in your browser settings, or enter cert numbers manually.'
          : cam === 'error'
          ? "Couldn't start the camera. Enter cert numbers manually, or use a handheld scanner."
          : cam === 'starting'
          ? 'Starting camera…'
          : 'Point at the barcode or QR code on the slab label'}
      </div>
      {toast ? (
        <div key={toast.id} className={'toast ' + (toast.ok ? 'ok' : 'bad')} role="status">
          {toast.text}
        </div>
      ) : null}

      <button className="pill manual" onClick={() => setManual(true)}>
        <KeypadIcon />
        Enter manually
      </button>

      <section className={'bsheet' + (open ? ' open' : '')}>
        <button className="hdl" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Shrink list' : 'Expand list'} />
        <div className="shh">
          <h2>{batch.length} scanned</h2>
          <div className="tot">
            <div>
              <span>Open offers</span>
              <b>{money(sum('offered'))}</b>
            </div>
            <div>
              <span>Paid to you</span>
              <b className="acc">{money(sum('paid'))}</b>
            </div>
          </div>
        </div>
        <div className="blist">
          {batch.length ? (
            batch.map((x) => (
              <div className="bi" key={x.k}>
                <span className="g">
                  {x.grader}
                  {x.grade ? <b>{x.grade}</b> : null}
                </span>
                <div className="bt">
                  <strong>
                    {x.state === 'looking'
                      ? 'Looking up…'
                      : x.card_name
                      ? [x.year, x.card_name].filter(Boolean).join(' ')
                      : `Cert ${x.cert}`}
                  </strong>
                  <span>
                    {x.state === 'found'
                      ? [x.brand, x.grade_label, '#' + x.cert].filter(Boolean).join(' · ')
                      : x.state === 'none'
                      ? `#${x.cert} · details not found, the buyer will check the cert`
                      : `#${x.cert}`}
                  </span>
                </div>
                <button className="x2" onClick={() => setBatch((b) => b.filter((y) => y.k !== x.k))} aria-label={`Remove cert ${x.cert}`}>
                  ×
                </button>
              </div>
            ))
          ) : (
            <p className="bempty">Scanned slabs show up here. Submit them together for offers.</p>
          )}
        </div>
        {batch.length ? (
          <button className="btn r big" onClick={submit} disabled={busy || batch.some((x) => x.state === 'looking')}>
            {busy ? 'Submitting…' : `Submit ${batch.length} for offers`}
          </button>
        ) : (
          <Link href="/cards" className="btn g big" style={{ display: 'grid', placeItems: 'center' }}>
            {offersReady ? `${offersReady} offer${offersReady > 1 ? 's' : ''} waiting · Your cards` : 'Your cards'}
          </Link>
        )}
      </section>

      {manual ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setManual(false)}>
          <form className="mbox" onSubmit={addTyped}>
            <h2>Enter a cert number</h2>
            <div className="grs" role="group" aria-label="Grading company">
              {GRADERS.map((g) => (
                <button type="button" key={g} aria-pressed={g === grader} onClick={() => setGrader(g)}>
                  {g}
                </button>
              ))}
            </div>
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              placeholder="Cert number"
              aria-label="Cert number"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="certin"
            />
            <div className="btns">
              <button className="btn r" disabled={!typed.trim()}>
                Add
              </button>
              <button type="button" className="btn g" onClick={() => setManual(false)}>
                Done
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  );
}

function SlabMark() {
  return (
    <svg viewBox="0 0 26 34" aria-hidden="true">
      <rect x="1" y="1" width="24" height="32" rx="3" fill="none" stroke="#ff3d52" strokeWidth="2.4" />
      <rect x="4" y="4" width="18" height="6" rx="1" fill="#ff3d52" />
      <rect x="5" y="13" width="16" height="17" rx="1" fill="none" stroke="#ff3d52" strokeWidth="1.8" />
    </svg>
  );
}
const PauseIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </svg>
);
const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
  </svg>
);
const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M8 8h8M8 12h8M8 16h5" />
  </svg>
);
const PersonIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);
const KeypadIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {[5, 11, 17].flatMap((y) => [6, 12, 18].map((x) => <circle key={x + '-' + y} cx={x} cy={y} r="1.8" />))}
  </svg>
);
