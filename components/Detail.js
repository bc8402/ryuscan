'use client';
import { useEffect, useRef } from 'react';
import Slab from './Slab';
import { STATUS, STEPS, STEP_INDEX } from '@/lib/status';
import { cardTitle, day } from '@/lib/client';

// Side sheet with a card's details. `side` is 0 for buyer labels, 1 for seller labels.
export default function Detail({ row, side, onClose, children, facts = [] }) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    closeRef.current && closeRef.current.focus();
    const k = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [row.id]);
  const si = STEP_INDEX[row.status];
  const all = [
    ['Grader', row.grader],
    ['Grade', row.grade_label || row.grade],
    ['Cert', row.cert],
    ['Card', row.card_name],
    ['Year', row.year],
    ['Set', row.brand],
    ['Number', row.card_number],
    ['Variety', row.variety],
    ['Submitted', day(row.created_at)],
    ...facts,
  ].filter((f) => f[1]);
  return (
    <div className="pan" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Card details">
        <button ref={closeRef} className="x" onClick={onClose} aria-label="Close">
          ×
        </button>
        <Slab row={row} big />
        <div>
          <span className={'chip ' + STATUS[row.status][2]}>{STATUS[row.status][side]}</span>
          <h2 style={{ marginTop: 10 }}>{cardTitle(row)}</h2>
        </div>
        {si != null && (
          <div className="steps">
            {STEPS.map((t, i) => (
              <div key={t} className={i <= si ? 'on' : ''}>
                {t}
              </div>
            ))}
          </div>
        )}
        {children}
        <dl>
          {all.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
