import { useEffect, useState, type ReactNode } from 'react';
import { gnot, short, span } from './format';
import { art, loadArt } from './scenes';
import type { BountySummary, Status } from './types';

const PATHS: Record<string, string> = {
  market: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  plus: 'M12 5v14M5 12h14',
  brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  tool: 'M5 12.5l4.5 4.5L19 7.5',
  scale: 'M12 4v16M7 20h10M5 8h14M5 8l-3 6h6zM19 8l-3 6h6z',
  book: 'M5 4h9a4 4 0 014 4v12H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  out: 'M8 7h9v9M17 7L7 17',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  wallet: 'M4 7h14a2 2 0 012 2v9H4zM4 7l11-3v3M16 13h1',
  split: 'M12 21V11M12 11L6 5M12 11l6-6M6 9V5h4M14 5h4v4',
  down: 'M12 5v14M6 13l6 6 6-6',
  dev: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
  design: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  docs: 'M6 4h9l4 4v12H6zM9 11h7M9 15h7',
  community: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c1-3 3-4 6-4s5 1 6 4M16 11a3 3 0 100-6M17 15c2 .4 3.3 1.7 4 4',
  other: 'M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11',
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.other} />
    </svg>
  );
}

/** The mark: a vault hand-wheel, eight handles around a keyhole. */
export function Mark({ size = 28, className = '' }: { size?: number | string; className?: string }) {
  return (
    <svg className={`mark ${className}`} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <g fill="currentColor">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 45})`}>
            <rect x="-4.2" y="-42" width="8.4" height="27" rx="4.2" />
            <circle cy="-41.5" r="7.2" />
          </g>
        ))}
        <path d="M0 -20a20 20 0 100 40 20 20 0 100-40zM0 -9a6 6 0 012.6 11.4L5 11H-5l2.4-8.6A6 6 0 010-9z" fillRule="evenodd" />
      </g>
    </svg>
  );
}

export const Logo = () => (
  <span className="logo"><Mark size={30} /><span>BountyVault</span></span>
);

const STATUS_WORDS: Record<Status, string> = {
  Open: 'Open', Assigned: 'In progress', Submitted: 'In review', Disputed: 'Disputed',
  Paid: 'Paid', Settled: 'Settled', Refunded: 'Refunded', Cancelled: 'Cancelled',
};
export const statusWords = (s: Status) => STATUS_WORDS[s] ?? s;

export const tone = (s: Status) => (s === 'Refunded' || s === 'Cancelled' ? 'tone-closed' : `tone-${s.toLowerCase()}`);

const STAGE: Record<Status, number> = { Open: 1, Assigned: 2, Submitted: 3, Disputed: 3, Paid: 4, Settled: 4, Refunded: 0, Cancelled: 0 };
/** Status as a word plus where the money is on its way: posted, taken, handed in, paid. */
export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`stage-mark ${tone(status)}`}>
    <b>{statusWords(status)}</b>
    <span aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= STAGE[status] ? 'on' : ''} />)}</span>
  </span>
);

/** Status as one solid word, where the steps are already drawn beside it. */
export const StatePill = ({ status }: { status: Status }) => <span className={`state ${tone(status)}`}>{statusWords(status)}</span>;

export function Amount({ value, size = 'm' }: { value: string | bigint; size?: 's' | 'm' | 'l' | 'xl' }) {
  return (
    <span className={`amount amount-${size}`}>
      <span className="amount-n">{gnot(value)}</span>
      <span className="amount-u">test GNOT</span>
    </span>
  );
}

/**
 * A square tile with the category's object; the line icon stands in until it is drawn.
 * `bounty` marks whose object it is, so it can travel between that bounty's row and page.
 */
export function CatTile({ category, bounty, children }: { category: string; bounty?: number; children?: ReactNode }) {
  const [pictures, setPictures] = useState(art.current);
  useEffect(() => {
    let live = true;
    if (!pictures[category]) void loadArt().then((drawn) => { if (live) setPictures(drawn); });
    return () => { live = false; };
  }, [category]);
  return (
    <span className="cat-tile" aria-hidden="true" data-art={bounty}>
      {pictures[category] ? <img src={pictures[category]} alt="" /> : <Icon name={category} size={20} />}
      {children}
    </span>
  );
}

/** A flat colour per address with its last two characters, so a party is recognisable. */
export function Avatar({ address, size = 32 }: { address: string; size?: number }) {
  let h = 0;
  for (const c of address) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span className="avatar" style={{ width: size, height: size, background: `hsl(${h} 70% 84%)`, color: `hsl(${h} 60% 22%)`, fontSize: size * 0.34 }} aria-hidden="true">
      {address.slice(-2)}
    </span>
  );
}

export function Address({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="muted">Not assigned</span>;
  return (
    <button type="button" className="address" title={value} aria-label={`Copy ${label ?? 'address'} ${value}`}
      onClick={() => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }, () => {})}>
      <Avatar address={value} size={24} />
      <span className="mono">{short(value)}</span>
      <Icon name={copied ? 'check' : 'copy'} size={14} />
    </button>
  );
}

/** What happens next and when, from the block time of the answer. */
export function nextDeadline(b: BountySummary): { label: string; at: number; left: number } | null {
  const pick = b.status === 'Open' || b.status === 'Assigned' ? { label: 'Work due', at: b.workDeadline }
    : b.status === 'Submitted' ? { label: 'Review ends', at: b.reviewDeadline }
    : b.status === 'Disputed' ? { label: 'Decision due', at: b.disputeDeadline }
    : null;
  return pick && { ...pick, left: pick.at - b.now };
}

export function dueWords(b: BountySummary): string {
  const d = nextDeadline(b);
  if (!d) return b.status === 'Paid' || b.status === 'Settled' ? 'Closed and paid' : 'Closed';
  return d.left <= 0 ? `${d.label.split(' ')[0]} time passed` : `${d.label} in ${span(d.left)}`;
}

/** One line of money status under a reward. */
export function moneyState(b: BountySummary): string {
  if (BigInt(b.escrow) > 0n) return 'locked in escrow';
  if (BigInt(b.workerPayout) === 0n) return 'returned to creator';
  return BigInt(b.creatorRefund) === 0n ? 'paid to worker' : `${gnot(b.workerPayout)} to worker`;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Mark size={56} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Notice({ tone: kind = 'info', children }: { tone?: 'info' | 'warn' | 'error'; children: ReactNode }) {
  return (
    <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      <Icon name={kind === 'info' ? 'lock' : 'alert'} />
      <div>{children}</div>
    </div>
  );
}

/** `group` is for a control that is not one input: a wrapping <label> would click its first button. */
export function Field({ label, hint, error, count, group, children }: { label: string; hint?: string; error?: string; count?: [number, number]; group?: boolean; children: ReactNode }) {
  const Box = group ? 'div' : 'label';
  return (
    <Box className={error ? 'field field-bad' : 'field'} {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="field-top">
        <span className="field-label">{label}</span>
        {count && <span className={count[0] > count[1] ? 'field-count over' : 'field-count'}>{count[0]} / {count[1]}</span>}
      </span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </Box>
  );
}

export const Skeleton = ({ rows = 4 }: { rows?: number }) => (
  <div className="skeleton" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <span key={i} style={{ animationDelay: `${i * 90}ms` }} />)}</div>
);
