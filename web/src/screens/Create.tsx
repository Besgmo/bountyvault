import { Suspense, useEffect, useMemo, useState } from 'react';
import { chain } from '../chain';
import { CONFIG, feeFor, storageFor } from '../config';
import { gnot, isAddress, parseGnot, short, span, stamp } from '../format';
import { useRead, useStore } from '../store';
import { CATEGORIES, type Category } from '../types';
import { Avatar, CatTile, Field, Icon, Notice } from '../ui';
import { pin } from '../pin';
import { CategoryScene, CoinScene } from '../scenes';
import { Words } from '../motion';
import { Chevron, Menu } from '../Menu';
import { DeadlinePicker, localInput } from '../DeadlinePicker';
import { devAccounts, propose, txStore, walletStore } from '../wallet';

const ABOUT: Record<Category, string> = {
  dev: 'Code, contracts, tests and tooling.',
  design: 'Interface, identity, illustration and motion.',
  docs: 'Guides, references and translations.',
  community: 'Events, support and moderation.',
  other: 'Anything with a result your arbiter can check.',
};

export function Create() {
  const wallet = useStore(walletStore);
  const accounts = useStore(devAccounts);
  const others = CONFIG.devSigner ? accounts.filter((a) => a.address !== wallet.address) : [];
  const stats = useRead('stats', chain.stats);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('dev');
  const [description, setDescription] = useState('');
  const [reward, setReward] = useState('10');
  const [arbiter, setArbiter] = useState('');
  const [due, setDue] = useState(() => localInput(new Date(Date.now() + 7 * 86400_000)));
  const [agreed, setAgreed] = useState(false);

  // The screen stays built, so the form is cleared once its bounty is on chain.
  const tx = useStore(txStore);
  const funded = tx.phase === 'confirmed' && tx.intent?.func === 'CreateBounty';
  useEffect(() => {
    if (!funded) return;
    setTitle('');
    setCategory('dev');
    setDescription('');
    setReward('10');
    setArbiter('');
    setDue(localInput(new Date(Date.now() + 7 * 86400_000)));
    setAgreed(false);
  }, [funded]);

  const now = stats.data?.now ?? Math.floor(Date.now() / 1000);
  const dueAt = Math.floor(new Date(due).getTime() / 1000);
  const amount = parseGnot(reward);
  const errors = useMemo(() => ({
    title: [...title].length > 96 ? 'At most 96 characters' : '',
    description: [...description].length > 1000 ? 'At most 1,000 characters' : '',
    reward: reward && !amount ? 'A positive number with at most 6 decimals' : '',
    arbiter: arbiter && !isAddress(arbiter) ? 'A g1 address, 40 characters' : arbiter.trim() === wallet.address && wallet.address ? 'The arbiter must be someone else' : '',
    due: !dueAt || dueAt < now + 900 ? 'At least 15 minutes from now' : dueAt > now + 180 * 86400 ? 'Within 180 days' : '',
  }), [title, description, reward, amount, arbiter, dueAt, now, wallet.address]);

  const complete = title.trim() && description.trim() && amount && arbiter && !Object.values(errors).some(Boolean) && agreed;
  const fee = feeFor('CreateBounty');
  const deposit = storageFor('CreateBounty');
  const half = amount ? gnot(amount / 2n) : '—';
  const rest = amount ? gnot(amount - amount / 2n) : '—';

  const publish = () => propose({
    func: 'CreateBounty',
    args: [title.trim(), category, description.trim(), String(amount), arbiter.trim(), String(dueAt)],
    send: amount!,
    title: 'Fund and publish',
    summary: `${gnot(amount!)} test GNOT moves into the realm now. The reward, deadline, arbiter and rules cannot be changed afterwards.`,
    done: 'Funded and published.',
  });

  return (
    <>
      <header className="page-head" data-reveal data-mask>
        <h1><Words text="Post a bounty" /></h1>
        <p>You lock the reward first. Contributors see that it is there before they apply.</p>
      </header>
      <div className="create-grid">
        <form className="card form" onSubmit={(e) => { e.preventDefault(); if (complete) publish(); }}>
          <Field label="Title" count={[[...title].length, 96]} error={errors.title}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Document every exported function of the orchard realm" />
          </Field>
          <fieldset className="field">
            <legend className="field-label">Category</legend>
            <div className="segments">
              {CATEGORIES.map((c) => (
                <label key={c.id} className={category === c.id ? 'segment on' : 'segment'}>
                  <input type="radio" name="category" checked={category === c.id} onChange={() => setCategory(c.id)} />
                  <span className="segment-art" data-art={c.id} aria-hidden="true"><Icon name={c.id} size={22} /></span>
                  {c.label}
                  <span className="segment-tick" aria-hidden="true"><Icon name="check" size={13} /></span>
                </label>
              ))}
              <Suspense fallback={null}>
                <CategoryScene value={category} />
              </Suspense>
            </div>
            <p className="field-hint" aria-live="polite">{ABOUT[category]}</p>
          </fieldset>
          <Field label="Task and acceptance criteria" count={[[...description].length, 1000]} error={errors.description}
            hint="Say what done looks like. The arbiter judges against this text. It is public.">
            <textarea rows={6} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={'What to make.\nAccepted when: …'} />
          </Field>
          <div className="form-row">
            <Field label="Reward (test GNOT)" error={errors.reward}>
              <input inputMode="decimal" value={reward} onChange={(e) => setReward(e.target.value)} />
            </Field>
            <Field group label="Work deadline (your time)" error={errors.due} hint={dueAt ? `${stamp(dueAt)}, in ${span(dueAt - now)}` : undefined}>
              <DeadlinePicker value={due} onChange={setDue} />
            </Field>
          </div>
          <Field group label="Arbiter address" error={errors.arbiter} hint="Someone both sides can accept. Cannot be you, cannot be replaced, takes no share.">
            <div className="with-pick">
              <input className="mono" aria-label="Arbiter address" value={arbiter} onChange={(e) => setArbiter(e.target.value)} placeholder="g1…" spellCheck={false} />
              {others.length > 0 && (
                <Menu className="pop-pick" align="right" label="Choose a test account as arbiter" trigger={<><span>Test accounts</span><Chevron /></>}
                  items={others.map((a) => ({
                    key: a.name, label: a.name, hint: short(a.address), icon: <Avatar address={a.address} size={30} />,
                    checked: arbiter === a.address, onSelect: () => setArbiter(a.address),
                  }))} />
              )}
            </div>
          </Field>
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>I have read the rules on the right. If my arbiter stays silent, the worker gets {half} and I get {rest} test GNOT.</span>
          </label>
          <button className="button button-plum button-wide" disabled={!complete} type="submit"><Icon name="lock" /> Review and fund {amount ? `${gnot(amount)} test GNOT` : ''}</button>
        </form>

        <aside className="create-side" ref={pin}>
          <section className="ticket">
                        <p className="ticket-label">What contributors will see</p>
            <div className="ticket-body">
              <CatTile category={category} />
              <div>
                <p className="ticket-title">{title.trim() || 'Your bounty title'}</p>
                <p className="ticket-meta">{CATEGORIES.find((c) => c.id === category)?.label} · due {stamp(dueAt || 0)}</p>
              </div>
            </div>
            <Suspense fallback={<div className="scene scene-coin" />}>
              <CoinScene value={amount ? gnot(amount) : '0'} />
            </Suspense>
            <p className="ticket-money"><Icon name="lock" size={14} /> {amount ? gnot(amount) : '0'} test GNOT locked on publish</p>
          </section>
          <section className="card">
            <h2>Where the money can go</h2>
            <ul className="paths">
              <li><span>You accept the work</span><b>worker 100%</b></li>
              <li><span>You are silent 48h after submission</span><b>worker 100%</b></li>
              <li><span>No submission by the deadline</span><b>you 100%</b></li>
              <li><span>You cancel before assigning</span><b>you 100%</b></li>
              <li><span>Dispute, arbiter decides within 48h</span><b>their split</b></li>
              <li><span>Dispute, arbiter silent</span><b>half and half</b></li>
            </ul>
          </section>
          <section className="card costs">
            <h2>You will sign</h2>
            <dl>
              <div><dt>Reward, held by the realm</dt><dd>{amount ? `${gnot(amount)} test GNOT` : '—'}</dd></div>
              <div><dt>Network fee, at most</dt><dd>{gnot(fee)} test GNOT</dd></div>
              <div><dt>Storage deposit, about</dt><dd>{gnot(deposit)} test GNOT</dd></div>
            </dl>
            <p className="muted small">On {CONFIG.chainName}. No platform fee. The storage deposit is Gno’s charge for keeping the record on chain.</p>
          </section>
          {wallet.phase !== 'ready' && <Notice tone="warn">You can fill this in now. Signing needs a wallet on {CONFIG.chainName}.</Notice>}
        </aside>
      </div>
    </>
  );
}
