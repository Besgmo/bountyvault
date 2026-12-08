import { CONFIG } from '../config';
import { gnot, span } from '../format';
import { useRead, useStore } from '../store';
import type { BountySummary } from '../types';
import { Amount, Empty, Icon, Notice, Skeleton } from '../ui';
import { connect, walletStore } from '../wallet';
import { Row } from '../Row';
import { Words } from '../motion';
import { mineKey, readMine, type View } from '../reads';

const COPY: Record<View, { title: string; lead: string; empty: string }> = {
  created: { title: 'My bounties', lead: 'Tasks you funded, and what each one is waiting for.', empty: 'You have not funded a bounty yet.' },
  work: { title: 'My work', lead: 'What you applied for and what is assigned to you.', empty: 'You have not applied to a bounty yet.' },
  arbitration: { title: 'Arbitration', lead: 'Bounties that name you as arbiter. Disputes come first.', empty: 'No bounty names you as its arbiter.' },
};

function nextStep(b: BountySummary, view: View, me: string): string {
  const left = (at: number) => (at > b.now ? `${span(at - b.now)} left` : 'time passed');
  if (b.status === 'Paid' || b.status === 'Settled') return view === 'created' ? `${gnot(b.workerPayout)} test GNOT paid` : view === 'work' ? (b.worker === me ? `You received ${gnot(b.workerPayout)} test GNOT` : 'Went to another applicant') : 'Closed';
  if (b.status === 'Refunded' || b.status === 'Cancelled') return 'Closed, creator refunded';
  if (view === 'created') {
    if (b.status === 'Open') return b.applications ? `Pick a worker, ${left(b.workDeadline)}` : `Waiting for applicants, ${left(b.workDeadline)}`;
    if (b.status === 'Assigned') return `Worker is on it, ${left(b.workDeadline)}`;
    if (b.status === 'Submitted') return `Review now, ${left(b.reviewDeadline)}`;
    return `Arbiter deciding, ${left(b.disputeDeadline)}`;
  }
  if (view === 'work') {
    if (b.worker && b.worker !== me) return 'Went to another applicant';
    if (b.status === 'Open') return 'Applied, waiting for the creator';
    if (b.status === 'Assigned') return `Submit your work, ${left(b.workDeadline)}`;
    if (b.status === 'Submitted') return `In review, ${left(b.reviewDeadline)}`;
    return `Arbiter deciding, ${left(b.disputeDeadline)}`;
  }
  return b.status === 'Disputed' ? `Decide the split, ${left(b.disputeDeadline)}` : 'No dispute';
}

export function Mine({ view }: { view: View }) {
  const wallet = useStore(walletStore);
  const me = wallet.phase === 'ready' ? wallet.address : '';
  const data = useRead(mineKey(view, me), () => readMine(view, me));
  const copy = COPY[view];
  const items = data.data ?? [];
  const live = items.filter((b) => BigInt(b.escrow) > 0n);
  const held = live.reduce((sum, b) => sum + BigInt(b.escrow), 0n);
  const received = items.reduce((sum, b) => sum + (b.worker === me ? BigInt(b.workerPayout) : 0n), 0n);

  return (
    <>
      <header className="page-head" data-reveal data-mask key={view}>
        <h1><Words text={copy.title} /></h1>
        <p>{copy.lead}</p>
      </header>
      {!me ? (
        <Empty title={CONFIG.devSigner ? 'Choose a test account' : 'Connect a wallet'}>
          <p className="muted">Your lists are read from the chain by your address.</p>
          {!CONFIG.devSigner && <button className="button button-plum" onClick={() => void connect()}><Icon name="wallet" /> Connect wallet</button>}
          {wallet.message && <Notice tone="warn">{wallet.message}</Notice>}
        </Empty>
      ) : data.loading && !data.data ? <Skeleton /> : (
        <>
          {data.error && <Notice tone="error">{data.error}</Notice>}
          <dl className="tiles">
            <div><dt>{view === 'work' ? 'Live tasks' : view === 'created' ? 'Live bounties' : 'Open disputes'}</dt><dd>{view === 'arbitration' ? items.filter((b) => b.status === 'Disputed').length : view === 'work' ? live.filter((b) => b.worker === me).length : live.length}</dd></div>
            <div><dt>{view === 'work' ? 'Locked for you' : view === 'created' ? 'Your money in escrow' : 'Value under your eye'}</dt><dd><Amount size="l" value={view === 'work' ? live.filter((b) => b.worker === me).reduce((s, b) => s + BigInt(b.escrow), 0n) : held} /></dd></div>
            <div><dt>{view === 'work' ? 'Received so far' : view === 'created' ? 'Paid to workers' : 'Decided'}</dt><dd>{view === 'arbitration' ? items.filter((b) => b.status === 'Settled').length : <Amount size="l" value={view === 'work' ? received : items.reduce((s, b) => s + BigInt(b.workerPayout), 0n)} />}</dd></div>
          </dl>
          {items.length === 0 ? (
            <Empty title={copy.empty}><a className="button button-plum" href={view === 'created' ? '#/new' : '#/'}>{view === 'created' ? 'Post a bounty' : 'Browse the market'}</a></Empty>
          ) : (
            <ul className="rows">{items.map((b) => <Row key={b.id} b={b} next={nextStep(b, view, me)} />)}</ul>
          )}
        </>
      )}
    </>
  );
}
