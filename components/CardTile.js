import Slab from './Slab';
import { STATUS } from '@/lib/status';
import { cardTitle, cardSub, money } from '@/lib/client';

export default function CardTile({ row, side, extra, onOpen }) {
  const showAmt = row.offer_cents != null && !row.passed && row.status !== 'new' && row.status !== 'withdrawn';
  return (
    <button className="card" onClick={() => onOpen(row)}>
      <Slab row={row} />
      <div className="cb">
        <b>{cardTitle(row)}</b>
        <span className="mt">{cardSub(row) || `${row.grader} ${row.grade || ''} · cert ${row.cert}`}</span>
        {extra ? <span className="mt">{extra}</span> : null}
        <div className="row">
          <span className={'chip ' + STATUS[row.status][2]}>{STATUS[row.status][side]}</span>
          <span className="amt">{showAmt ? money(row.offer_cents) : ''}</span>
        </div>
      </div>
    </button>
  );
}
