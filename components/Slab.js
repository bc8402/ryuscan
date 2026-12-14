// A drawn slab standing in for a photo: grader and grade on the label, cert in the window.
export default function Slab({ row, big = false }) {
  return (
    <div className={big ? 'th big-th' : 'th'}>
      <div className="slab">
        <div className="lab">
          <span>{row.grader || 'Slab'}</span>
          <b>{row.grade || '–'}</b>
        </div>
        <div className="win">
          {row.card_name ? <strong>{row.card_name}</strong> : null}
          <span>#{row.cert}</span>
        </div>
      </div>
    </div>
  );
}
