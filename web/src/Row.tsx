import type { CSSProperties } from 'react';
import { gnot, plural } from './format';
import { categoryLabel, type BountySummary } from './types';
import { CatTile, Icon, StatusBadge, dueWords, moneyState } from './ui';

/** One bounty as an editorial row: what it is, what happens next, what is locked. */
export function Row({ b, next, order = 0 }: { b: BountySummary; next?: string; order?: number }) {
  return (
    <li data-reveal style={{ '--i': order % 6 } as CSSProperties}>
      <a className="row" href={`#/b/${b.id}`}>
        <span className="row-coin" aria-hidden="true"><CatTile category={b.category} bounty={b.id} /></span>
        <span className="row-main">
          <span className="row-title">{b.title}</span>
          <span className="row-meta">
            <span>{categoryLabel(b.category)}</span>
            <span className={next ? 'row-next' : ''}>{next ?? dueWords(b)}</span>
            {b.status === 'Open' && !next && <span className="row-apps">{plural(b.applications, 'applicant')}</span>}
          </span>
        </span>
        <span className="row-status"><StatusBadge status={b.status} /></span>
        <span className="row-money">
          <b>{gnot(b.reward)}</b>
          <small>test GNOT · {moneyState(b)}</small>
        </span>
        <span className="row-go" aria-hidden="true"><Icon name="arrow" size={20} /></span>
      </a>
    </li>
  );
}
