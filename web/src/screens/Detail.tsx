import { Suspense, useState } from 'react';
import { chain } from '../chain';
import { CONFIG } from '../config';
import { gnot, isAddress, parseGnot, short, span, stamp } from '../format';
import { useRead, useStore } from '../store';
import { categoryLabel, type ActivityEntry, type Application, type Bounty, type Status } from '../types';
import { Address, Amount, Avatar, CatTile, Empty, Field, Icon, Notice, Skeleton, StatePill, nextDeadline } from '../ui';
import { pin } from '../pin';
import { HeroScene, ObjectScene } from '../scenes';
import { Words } from '../motion';
import { connect, propose, walletStore } from '../wallet';

export function Detail({ id }: { id: number }) {
  const bounty = useRead(`bounty-${id}`, () => chain.bounty(id));
  const apps = useRead(`apps-${id}`, () => chain.applications(id));
  const log = useRead(`log-${id}`, () => chain.activity(id));
  const wallet = useStore(walletStore);

  if (bounty.loading && !bounty.data) return <Skeleton rows={5} />;
  if (bounty.error && !bounty.data) return <Notice tone="error">{bounty.error}</Notice>;
  const b = bounty.data;
  if (!b) return <Empty title="Bounty not found"><a className="button" href="#/">Back to the market</a></Empty>;

  const me = wallet.phase === 'ready' ? wallet.address : '';
  const applications = apps.data?.items ?? [];

  return (
    <article className="detail">
      <a className="back" href="#/"><Icon name="back" size={16} /> All bounties</a>
      <header className="detail-head" data-reveal data-mask>
        <p className="detail-meta"><StatePill status={b.status} /><span>{categoryLabel(b.category)}</span></p>
        <h1><Words text={b.title} /></h1>
        <CatTile category={b.category} bounty={b.id}><Suspense fallback={null}><ObjectScene category={b.category} /></Suspense></CatTile>
      </header>

      <Timeline b={b} log={log.data?.items ?? []} />

      <div className="detail-grid">
        <div className="detail-main" ref={pin}>
          <section className="card">
            <h2>Task and acceptance criteria</h2>
            <p className="prose">{b.description}</p>
          </section>

          {b.submissionRef && (
            <section className="card">
              <h2>Deliverable</h2>
              <div className="deliverable">
                <Icon name="out" />
                {/^https:\/\//i.test(b.submissionRef)
                  ? <a className="mono" href={b.submissionRef} target="_blank" rel="noreferrer noopener nofollow">{b.submissionRef}</a>
                  : <span className="mono">{b.submissionRef}</span>}
              </div>
              <p className="muted small">Submitted {stamp(b.submittedAt)}. The link was written by the worker: check where it goes before you open it.</p>
            </section>
          )}

          {b.disputeReason && (
            <section className="card card-flag">
              <h2>Dispute</h2>
              <p className="prose">{b.disputeReason}</p>
              <p className="muted small">Opened by the {b.disputedBy === b.creator ? 'creator' : 'worker'}.</p>
              {b.resolutionReason && (<><h3>Arbiter’s decision</h3><p className="prose">{b.resolutionReason}</p></>)}
            </section>
          )}

          {(b.status === 'Open' || applications.length > 0) && (
            <section className="card">
              <h2>Applicants <span className="count">{applications.length}</span></h2>
              {applications.length === 0 ? <p className="muted">No one has applied yet.</p> : (
                <ul className="applicants">
                  {applications.map((a) => <Applicant key={a.applicant} a={a} b={b} me={me} />)}
                </ul>
              )}
            </section>
          )}

          <section className="card">
            <h2>History <span className="count">bounty #{b.id}</span></h2>
            <History b={b} items={log.data?.items ?? []} />
            {CONFIG.gnoweb && (
              <a className="link" href={`${CONFIG.gnoweb}/${CONFIG.realm.replace('gno.land/', '')}:bounty/${b.id}`} target="_blank" rel="noreferrer noopener">
                Read this record on gnoweb <Icon name="out" size={14} />
              </a>
            )}
          </section>
        </div>

        <aside className="detail-side" ref={pin}>
          <VaultPanel b={b} />
          <Actions key={`${b.id}:${b.status}:${me}`} b={b} me={me} applied={applications.some((a) => a.applicant === me)} />
        </aside>
      </div>
    </article>
  );
}

const ENDINGS: Partial<Record<Status, string>> = { Paid: 'Paid in full', Settled: 'Split', Refunded: 'Refunded', Cancelled: 'Cancelled' };

function Timeline({ b, log }: { b: Bounty; log: ActivityEntry[] }) {
  const at = (action: string) => log.find((e) => e.action === action)?.at ?? 0;
  const closedEarly = b.status === 'Refunded' || b.status === 'Cancelled';
  const steps = [
    { label: 'Funded', at: b.createdAt, done: true },
    { label: 'Assigned', at: at('assigned'), done: !!b.worker },
    { label: 'Submitted', at: b.submittedAt, done: !!b.submittedAt },
    ...(b.disputeReason ? [{ label: 'Disputed', at: at('disputed'), done: true }] : []),
    { label: ENDINGS[b.status] ?? 'Settlement', at: b.closedAt, done: !!b.closedAt },
  ].filter((s) => !closedEarly || s.done);
  const current = b.closedAt ? -1 : steps.findIndex((s) => !s.done);
  return (
    <ol className="progress" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.label} className={s.done ? 'done' : i === current ? 'current' : ''} style={{ animationDelay: `${i * 60}ms` }}>
          <span className="bar" />
          <span className="step">{s.label}</span>
          <span className="when">{s.done && s.at ? stamp(s.at) : i === current ? 'Next' : ''}</span>
        </li>
      ))}
    </ol>
  );
}

function VaultPanel({ b }: { b: Bounty }) {
  const reward = BigInt(b.reward);
  const pct = (v: string) => Number((BigInt(v) * 1000n) / reward) / 10;
  const held = BigInt(b.escrow) > 0n;
  const d = nextDeadline(b);
  const start = b.status === 'Submitted' ? b.submittedAt : b.status === 'Disputed' ? (d?.at ?? 0) - b.disputePeriod : b.createdAt;
  const passed = d ? Math.min(1, Math.max(0, (b.now - start) / Math.max(1, d.at - start))) : 1;
  return (
    <section className={held ? 'vault vault-held' : 'vault'}>
      <div className="vault-3d" aria-hidden="true"><Suspense fallback={null}><HeroScene compact violet /></Suspense></div>
      <p className="vault-label"><Icon name={held ? 'lock' : 'check'} size={15} /> {held ? 'Locked in escrow' : 'Paid out of escrow'}</p>
      <Amount value={held ? b.escrow : b.reward} size="xl" />
      <div className="split" role="img" aria-label={`Held ${gnot(b.escrow)}, to worker ${gnot(b.workerPayout)}, to creator ${gnot(b.creatorRefund)} test GNOT`}>
        <span className="split-held" style={{ width: `${pct(b.escrow)}%` }} />
        <span className="split-worker" style={{ width: `${pct(b.workerPayout)}%` }} />
        <span className="split-creator" style={{ width: `${pct(b.creatorRefund)}%` }} />
      </div>
      <dl className="split-key">
        <div><dt><i className="k-held" />Held</dt><dd>{gnot(b.escrow)}</dd></div>
        <div><dt><i className="k-worker" />To worker</dt><dd>{gnot(b.workerPayout)}</dd></div>
        <div><dt><i className="k-creator" />To creator</dt><dd>{gnot(b.creatorRefund)}</dd></div>
      </dl>
      <dl className="parties">
        <div><dt>Creator</dt><dd><Address value={b.creator} label="creator" /></dd></div>
        <div><dt>Worker</dt><dd><Address value={b.worker} label="worker" /></dd></div>
        <div><dt>Arbiter</dt><dd><Address value={b.arbiter} label="arbiter" /></dd></div>
      </dl>
      {d && (
        <div className="deadline">
          <strong>{d.left > 0 ? `${d.label} in ${span(d.left)}` : `${d.label.split(' ')[0]} time has passed`}</strong>
          <span>{stamp(d.at)}</span>
          <i style={{ transform: `scaleX(${passed})` }} />
        </div>
      )}
      <p className="rule">{ruleFor(b)}</p>
    </section>
  );
}

/** What the chain will do if nobody else acts, in one sentence. */
function ruleFor(b: Bounty): string {
  const half = gnot(BigInt(b.reward) / 2n);
  const rest = gnot(BigInt(b.reward) - BigInt(b.reward) / 2n);
  switch (b.status) {
    case 'Open': return 'No worker assigned or no submission by the work deadline: anyone can send the whole reward back to the creator.';
    case 'Assigned': return 'No submission by the work deadline: anyone can send the whole reward back to the creator.';
    case 'Submitted': return 'No acceptance and no dispute before the review ends: anyone can release the whole reward to the worker.';
    case 'Disputed': return `The arbiter decides the split. If they do not in time: ${half} to the worker and ${rest} to the creator.`;
    case 'Paid': return 'The worker received the whole reward. This record is final.';
    case 'Settled': return 'The reward was split after a dispute. This record is final.';
    case 'Refunded': return 'No work arrived in time, so the creator was refunded. This record is final.';
    case 'Cancelled': return 'Cancelled before a worker was assigned. This record is final.';
  }
}

function Applicant({ a, b, me }: { a: Application; b: Bounty; me: string }) {
  const canAssign = me === b.creator && b.status === 'Open' && b.now < b.workDeadline;
  return (
    <li className={a.applicant === b.worker ? 'applicant chosen' : 'applicant'}>
      <Avatar address={a.applicant} size={40} />
      <div>
        <p className="applicant-who"><span className="mono">{short(a.applicant)}</span>{a.applicant === b.worker && <span className="tag">Assigned</span>}{a.applicant === me && <span className="tag">You</span>}</p>
        <p>{a.message}</p>
        <p className="muted small">Applied {stamp(a.createdAt)}</p>
      </div>
      {canAssign && (
        <button className="button button-small" onClick={() => propose({
          func: 'AssignWorker', args: [String(b.id), a.applicant], send: 0n,
          title: 'Assign this worker',
          summary: `${short(a.applicant)} gets bounty #${b.id}. You can no longer cancel it; the reward stays ${gnot(b.reward)} test GNOT.`,
          done: 'Worker assigned.',
        })}>Assign</button>
      )}
    </li>
  );
}

const ACTION_WORDS: Record<string, string> = {
  created: 'Funded and published', assigned: 'Worker assigned', submitted: 'Work submitted', approved: 'Accepted and paid',
  cancelled: 'Cancelled and refunded', disputed: 'Dispute opened', resolved: 'Arbiter split the reward',
  expired: 'Deadline passed: refunded', 'review-expired': 'Review passed: paid', fallback: 'Arbiter silent: split by the rule',
};

function History({ b, items }: { b: Bounty; items: ActivityEntry[] }) {
  const who = (a: string) => (a === b.creator ? 'Creator' : a === b.worker ? 'Worker' : a === b.arbiter ? 'Arbiter' : 'Anyone');
  return (
    <ol className="history">
      {[...items].reverse().map((e) => (
        <li key={`${e.height}-${e.action}`}>
          <span className={`history-icon h-${e.status.toLowerCase()}`}><Icon name={e.status === 'Disputed' ? 'alert' : e.action === 'resolved' || e.action === 'fallback' ? 'split' : e.status === 'Open' ? 'lock' : 'check'} size={14} /></span>
          <span className="history-main">
            <strong>{ACTION_WORDS[e.action] ?? e.action}</strong>
            <span className="muted small">{who(e.actor)} <span className="mono">{short(e.actor)}</span></span>
          </span>
          <span className="history-side">
            <span>{stamp(e.at)}</span>
            <span className="mono muted">block {e.height}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Actions({ b, me, applied }: { b: Bounty; me: string; applied: boolean }) {
  const [text, setText] = useState('');
  const [toWorker, setToWorker] = useState(() => gnot(BigInt(b.reward) / 2n).replace(/,/g, ''));
  const wallet = useStore(walletStore);
  const id = String(b.id);
  const isCreator = me === b.creator;
  const isWorker = me === b.worker;
  const isArbiter = me === b.arbiter;
  const before = (at: number) => b.now < at;
  const blocks: React.ReactNode[] = [];
  const final = ['Paid', 'Settled', 'Refunded', 'Cancelled'].includes(b.status);
  if (final) return null;

  const simple = (key: string, label: string, hint: string, intent: Parameters<typeof propose>[0], style = 'button') => (
    <div className="action" key={key}>
      <button className={style} onClick={() => propose(intent)}>{label}</button>
      <p className="muted small">{hint}</p>
    </div>
  );

  if (!me) {
    return (
      <section className="card actions">
        <h2>Your move</h2>
        <p className="muted">{CONFIG.devSigner ? 'Choose a test account in the top bar to act on this bounty.' : wallet.phase === 'wrongNetwork' ? `Switch your wallet to ${CONFIG.chainName} to act.` : 'Connect a wallet to apply, submit, accept or decide.'}</p>
        {wallet.phase !== 'wrongNetwork' && !CONFIG.devSigner && <button className="button" onClick={() => void connect()}><Icon name="wallet" /> Connect wallet</button>}
        {wallet.message && <Notice tone="warn">{wallet.message}</Notice>}
      </section>
    );
  }

  if (b.status === 'Open' && before(b.workDeadline) && !isCreator && !isArbiter) {
    blocks.push(applied ? <p key="applied" className="muted">You have applied. The creator picks one applicant.</p> : (
      <div className="action" key="apply">
        <Field label="Why you" hint="Public. Applying accepts the terms above." count={[text.length, 400]}>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="What you have done that is like this, and when you can deliver." />
        </Field>
        <button className="button button-plum" disabled={!text.trim() || text.length > 400} onClick={() => propose({
          func: 'Apply', args: [id, text.trim()], send: 0n, title: 'Apply for this bounty',
          summary: 'Your address and message become public. You accept the deadline, review period and dispute rule.', done: 'Application sent.',
        })}>Apply</button>
      </div>
    ));
  }
  if (b.status === 'Open' && isCreator) {
    blocks.push(simple('cancel', 'Cancel and refund', `Returns ${gnot(b.reward)} test GNOT to you. Possible only before you assign a worker.`,
      { func: 'CancelOpenBounty', args: [id], send: 0n, title: 'Cancel this bounty', summary: `The whole reward, ${gnot(b.reward)} test GNOT, returns to you and the bounty closes for good.`, done: 'Cancelled and refunded.' }, 'button button-line'));
  }
  if (b.status === 'Assigned' && isWorker && before(b.workDeadline)) {
    blocks.push(
      <div className="action" key="submit">
        <Field label="Link or hash of the work" hint="https://, ipfs:// or a hash. It is public." count={[text.length, 300]}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="https://github.com/you/repo/pull/12" />
        </Field>
        <button className="button button-plum" disabled={!text.trim() || /\s/.test(text.trim())} onClick={() => propose({
          func: 'SubmitWork', args: [id, text.trim()], send: 0n, title: 'Submit your work',
          summary: 'The creator has 48 hours to accept or dispute. After that the whole reward can be released to you.', done: 'Work submitted.',
        })}>Submit work</button>
      </div>,
    );
  }
  if (b.status === 'Submitted' && before(b.reviewDeadline)) {
    if (isCreator) {
      blocks.push(simple('approve', `Accept and pay ${gnot(b.reward)} test GNOT`, 'Sends the whole reward to the worker. This cannot be undone.',
        { func: 'ApproveWork', args: [id], send: 0n, title: 'Accept the work and pay', summary: `${gnot(b.reward)} test GNOT goes to ${short(b.worker)}. The bounty becomes Paid and cannot be reopened.`, done: 'Paid to the worker.' }, 'button button-plum'));
    }
    if (isCreator || isWorker) {
      blocks.push(
        <details className="action" key="dispute">
          <summary>Open a dispute</summary>
          <Field label="What is wrong" hint="Public. The arbiter reads this." count={[text.length, 500]}>
            <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <button className="button button-danger" disabled={!text.trim() || text.length > 500} onClick={() => propose({
            func: 'OpenDispute', args: [id, text.trim()], send: 0n, title: 'Open a dispute',
            summary: 'The arbiter has 48 hours to split the reward. If they do not, the worker gets half and the creator the rest.', done: 'Dispute opened.',
          })}>Open dispute</button>
        </details>,
      );
    }
  }
  if (b.status === 'Disputed' && isArbiter && before(b.disputeDeadline)) {
    const w = toWorker.trim() === '0' ? 0n : parseGnot(toWorker);
    const ok = w !== null && w <= BigInt(b.reward);
    const rest = ok ? BigInt(b.reward) - w : 0n;
    blocks.push(
      <div className="action" key="resolve">
        <Field label="Worker receives (test GNOT)" hint={ok ? `Creator receives ${gnot(rest)}` : undefined} error={ok ? undefined : `Enter 0 to ${gnot(b.reward)}`}>
          <input inputMode="decimal" value={toWorker} onChange={(e) => setToWorker(e.target.value)} />
        </Field>
        <input type="range" aria-label="Share to the worker" min={0} max={100} value={ok ? Number((w * 100n) / BigInt(b.reward)) : 50}
          onChange={(e) => setToWorker(gnot((BigInt(b.reward) * BigInt(e.target.value)) / 100n).replace(/,/g, ''))} />
        <Field label="Reason" hint="Public and final." count={[text.length, 500]}>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <button className="button button-plum" disabled={!ok || !text.trim() || text.length > 500} onClick={() => propose({
          func: 'ResolveDispute', args: [id, String(w), text.trim()], send: 0n, title: 'Decide the dispute',
          summary: `${gnot(w!)} test GNOT to the worker and ${gnot(rest)} to the creator, in one transaction. Final.`, done: 'Dispute decided and paid out.',
        })}>Split and pay</button>
      </div>,
    );
  }

  // Anyone can run the rule that applies after a deadline.
  if ((b.status === 'Open' || b.status === 'Assigned') && !before(b.workDeadline)) {
    blocks.push(simple('expired', 'Refund the creator', 'The work deadline has passed. Anyone can run this rule.',
      { func: 'FinalizeExpired', args: [id], send: 0n, title: 'Refund after the deadline', summary: `${gnot(b.reward)} test GNOT returns to the creator.`, done: 'Refunded.' }));
  }
  if (b.status === 'Submitted' && !before(b.reviewDeadline)) {
    blocks.push(simple('review', 'Release the reward', 'The review period ended without a dispute. Anyone can run this rule.',
      { func: 'FinalizeReview', args: [id], send: 0n, title: 'Release after review', summary: `${gnot(b.reward)} test GNOT goes to the worker.`, done: 'Released to the worker.' }, 'button button-plum'));
  }
  if (b.status === 'Disputed' && !before(b.disputeDeadline)) {
    blocks.push(simple('fallback', 'Apply the fallback split', 'The arbiter did not decide in time. Anyone can run this rule.',
      { func: 'FinalizeDispute', args: [id], send: 0n, title: 'Fallback split', summary: `${gnot(BigInt(b.reward) / 2n)} test GNOT to the worker, ${gnot(BigInt(b.reward) - BigInt(b.reward) / 2n)} to the creator.`, done: 'Split by the rule.' }));
  }

  if (!blocks.length) {
    const waiting = b.status === 'Open' ? (isArbiter ? 'You arbitrate this bounty if it is disputed.' : 'Waiting for applicants.')
      : b.status === 'Assigned' ? 'Waiting for the worker to submit.'
      : b.status === 'Submitted' ? 'Waiting for the creator to review.'
      : 'Waiting for the arbiter to decide.';
    blocks.push(<p key="wait" className="muted">{waiting}</p>);
  }

  return (
    <section className="card actions">
      <h2>Your move <span className="role">{isCreator ? 'Creator' : isWorker ? 'Worker' : isArbiter ? 'Arbiter' : isAddress(me) ? 'Visitor' : ''}</span></h2>
      {blocks}
    </section>
  );
}
