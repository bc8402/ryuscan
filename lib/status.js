// Where a submission stands, worked out from its columns.
export function statusOf(r) {
  if (r.withdrawn) return 'withdrawn';
  if (r.paid_at) return 'paid';
  if (r.received_at) return 'received';
  if (r.passed) return 'passed';
  if (r.offer_cents == null) return 'new';
  const current =
    r.response && r.response_offer_at && r.offer_at && Date.parse(r.response_offer_at) === Date.parse(r.offer_at);
  if (current && r.response === 'accepted') return r.shipped_at ? 'shipped' : 'accepted';
  if (current && r.response === 'declined') return 'declined';
  return 'offered';
}

// [buyer label, seller label, chip class]
export const STATUS = {
  new: ['Needs offer', 'Waiting for an offer', ''],
  offered: ['Offer sent', 'Offer ready', 's-off'],
  accepted: ['Accepted · to ship', 'Accepted · ship it', 's-acc'],
  shipped: ['Shipped to you', 'Shipped', 's-acc'],
  received: ['Received · to pay', 'Received · payment pending', 's-rec'],
  paid: ['Paid', 'Paid', 's-paid'],
  declined: ['Declined by seller', 'You declined', 's-x'],
  passed: ['Passed', 'Not buying this one', 's-x'],
  withdrawn: ['Withdrawn', 'Withdrawn', 's-x'],
};

export const STEPS = ['Submitted', 'Offer', 'Accepted', 'Shipped', 'Received', 'Paid'];
export const STEP_INDEX = { new: 0, offered: 1, accepted: 2, shipped: 3, received: 4, paid: 5 };

export const GRADERS = ['PSA', 'BGS', 'CGC', 'SGC', 'TAG'];

// Every column a seller may see about their own cards (no private comps).
export const SELLER_COLS =
  'id,grader,cert,grade,grade_label,card_name,year,brand,card_number,variety,created_at,withdrawn,offer_cents,offer_note,offer_at,passed,response,response_offer_at,response_at,ship_carrier,ship_tracking,shipped_at,received_at,paid_at,paid_note';

// Pull a cert number out of whatever a barcode or QR code holds.
// PSA QR codes hold a URL like https://www.psacard.com/cert/12345678; label barcodes hold the number.
export function parseCert(text) {
  const t = String(text || '').trim();
  const m = t.match(/cert\/(\d{5,12})/i) || t.match(/^\D{0,6}(\d{5,12})\D{0,6}$/);
  return m ? { cert: m[1], psa: /psacard/i.test(t) } : null;
}
