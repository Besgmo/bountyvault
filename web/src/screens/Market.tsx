import { Suspense, useMemo, useRef, useState, type CSSProperties } from 'react';
import { chain } from '../chain';
import { day, gnot, plural, short, stamp } from '../format';
import { nextMove, type Move } from '../nextMove';
import { Row } from '../Row';
import { Ticker } from '../Ticker';
import { Story } from '../Story';
import { dataVersion, useRead, useStore } from '../store';
import { HackathonBanner } from '../Hackathon';
import { CATEGORIES, categoryLabel, type BountySummary, type Category, type Status } from '../types';
import { Count, Words, useDark, useMedia } from '../motion';
import { CatTile, Empty, Icon, Mark, Notice, Skeleton, dueWords, moneyState, statusWords } from '../ui';
import { walletStore } from '../wallet';
import { Chevron, Menu } from '../Menu';
import { ThemeButton } from '../theme';
import { AccountMenu } from '../AccountMenu';
import { readList } from '../reads';
import { HeroScene } from '../scenes';

const GROUPS: { id: string; label: string; statuses: Status[] }[] = [
  { id: 'all', label: 'All', statuses: [] },
  { id: 'open', label: 'Open', statuses: ['Open'] },
  { id: 'active', label: 'In progress', statuses: ['Assigned', 'Submitted', 'Disputed'] },
  { id: 'done', label: 'Paid out', statuses: ['Paid', 'Settled'] },
  { id: 'closed', label: 'Closed', statuses: ['Refunded', 'Cancelled'] },
];

type Sort = 'new' | 'reward' | 'due';
const SORTS: { id: Sort; label: string; hint: string }[] = [
  { id: 'new', label: 'Newest', hint: 'Latest posted first' },
  { id: 'reward', label: 'Largest reward', hint: 'Most locked first' },
  { id: 'due', label: 'Closing soonest', hint: 'Open tasks by deadline' },
];

/** Money movements, newest first, read from the listed bounties themselves. */
function movements(items: BountySummary[]) {
  return items.flatMap((b) => {
    const funded = { key: `${b.id}-in`, b, at: b.createdAt, word: 'Funded', value: `−${gnot(b.reward)}`, gain: false };
    if (!b.closedAt) return [funded];
    const paid = BigInt(b.workerPayout) > 0n;
    return [funded, {
      key: `${b.id}-out`, b, at: b.closedAt, gain: paid,
      word: paid ? (BigInt(b.creatorRefund) > 0n ? 'Split by the arbiter' : 'Paid to the worker') : 'Returned to the creator',
      value: paid ? `+${gnot(b.workerPayout)}` : `+${gnot(b.creatorRefund)}`,
    }];
  }).sort((a, c) => c.at - a.at || c.key.localeCompare(a.key));
}

export function Market({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  const stats = useRead('stats', chain.stats);
  const pages = useRef(1);
  const list = useRead('list', () => readList(pages.current));
  // `asked` is how many tasks were listed when older ones were asked for: the button waits for more.
  const [asked, setAsked] = useState(0);
  const older = () => { setAsked(list.data?.items.length ?? 0); pages.current += 1; dataVersion.set((n) => n + 1); };
  const waiting = asked > 0 && list.data?.items.length === asked;
  const wallet = useStore(walletStore);
  const me = wallet.phase === 'ready' ? wallet.address : '';
  const [group, setGroup] = useState('all');
  const [category, setCategory] = useState<Category | ''>('');
  const [sort, setSort] = useState<Sort>('new');
  const [mine, setMine] = useState(false);
  const phone = useMedia('(max-width: 760px)');
  const dark = useDark();

  const items = list.data?.items ?? [];
  const inGroup = (b: BountySummary, id: string) => {
    const g = GROUPS.find((x) => x.id === id)!;
    return !g.statuses.length || g.statuses.includes(b.status);
  };
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    const out = items.filter((b) => inGroup(b, group) && (!category || b.category === category) &&
      (!words || `${b.title} ${b.excerpt} ${b.creator}`.toLowerCase().includes(words)));
    if (sort === 'reward') out.sort((a, b) => Number(BigInt(b.reward) - BigInt(a.reward)));
    if (sort === 'due') out.sort((a, b) => (a.status === 'Open' ? a.workDeadline : Infinity) - (b.status === 'Open' ? b.workDeadline : Infinity));
    return out;
  }, [items, group, category, sort, query]);

  const open = items.filter((b) => b.status === 'Open');
  const live = items.filter((b) => BigInt(b.escrow) > 0n);
  const feed = movements(items);
  const escrowed = stats.data ? gnot(stats.data.escrowed) : '—';
  const paidOut = stats.data ? gnot(stats.data.paidOut) : '—';
  const move = nextMove(items, me);
  const involved = items.filter((b) => me && [b.creator, b.worker, b.arbiter].includes(me));
  const phoneList = (mine ? involved : query ? shown : items).filter((b) => !category || b.category === category);
  const filtered = group !== 'all' || !!category || !!query;
  const clear = () => { setGroup('all'); setCategory(''); onQuery(''); };
  const categoryItems = [{ id: '' as const, label: 'All categories' }, ...CATEGORIES].map((c) => ({
    key: c.id || 'all', label: c.label, checked: category === c.id, onSelect: () => setCategory(c.id),
    icon: <span className="item-icon"><Icon name={c.id || 'market'} size={15} /></span>,
  }));
  const top = Math.max(0, ...live.map((b) => Number(b.reward)));
  const coins = live.map((b) => ({ id: b.id, value: gnot(b.reward), units: top ? Number(b.reward) : 0, title: b.title, note: statusWords(b.status) }));

  return (
    <>
      <section className="phone-home" aria-label="Overview">
        <div className="phone-head">
          <div className="phone-hello">
            <Mark size={40} />
            <span>{me ? 'Welcome back' : 'Test escrow'}<b>{me ? short(me) : 'BountyVault'}</b></span>
            {phone && <div className="phone-tools"><ThemeButton /><AccountMenu bare /></div>}
          </div>
          <p className="phone-label">Locked in escrow</p>
          <p className="phone-balance"><Count value={escrowed} /><span>test GNOT</span></p>
          {phone && <div className="phone-vault"><Suspense fallback={null}><HeroScene compact /></Suspense></div>}
          <p className="phone-change">{plural(live.length, 'live bounty').replace('bountys', 'bounties')} · {paidOut} test GNOT paid out</p>
          <div className="phone-actions">
            <a href="#/new"><Icon name="plus" /> Post bounty</a>
            <a href="#/work"><Icon name="check" /> My work</a>
            <a className="phone-square" href="#/how" aria-label="How money moves"><Icon name="book" /></a>
          </div>
        </div>
        <NextMove move={move} />
        {phone && <HackathonBanner />}
        <h2 className="phone-h">Bounties</h2>
        <label className="phone-search">
          <Icon name="search" />
          <span className="sr-only">Search bounties</span>
          <input type="search" value={query} placeholder="Search tasks" onChange={(e) => onQuery(e.target.value)} />
        </label>
        <div className="pills">
          <div className="pills-tabs" role="tablist" aria-label="List">
            <button role="tab" aria-selected={!mine} onClick={() => setMine(false)}>All</button>
            <button role="tab" aria-selected={mine} onClick={() => setMine(true)}>With you{involved.length ? ` · ${involved.length}` : ''}</button>
          </div>
          {phone && <Menu className="pop-chip" align="right" label="Category" items={categoryItems} trigger={<><span>{category ? categoryLabel(category) : 'Category'}</span><Chevron /></>} />}
        </div>
        {phoneList.length === 0 ? <p className="muted">{query || category ? 'Nothing matches.' : mine ? (me ? 'No bounty names you yet.' : 'Connect a wallet to see yours.') : 'Nothing here yet.'}</p> : (
          <ul className="feed">
            {phoneList.map((b, i) => (
              <li key={b.id} data-reveal style={{ '--i': i % 6 } as CSSProperties}>
                <a href={`#/b/${b.id}`}>
                  <CatTile category={b.category} bounty={b.id} />
                  <span className="feed-main"><strong>{b.title}</strong><span>{b.closedAt ? moneyState(b) : dueWords(b)}</span></span>
                  <span className="feed-value">{gnot(b.reward)}<small>test GNOT</small></span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {phone && !!list.data?.next && <button type="button" className="button button-line older" onClick={older}>Show older tasks</button>}
      </section>

      <section className="hero">
        <h1>
          {['Paid before', 'the work starts.'].map((line, i) => (
            <span className="line" key={line}><span style={{ animationDelay: `${i * 90}ms` }}>{line}</span></span>
          ))}
        </h1>
        <div className="hero-object">
          {!phone && (
            <Suspense fallback={<div className="scene"><Mark size="60%" /></div>}>
              <HeroScene coins={coins} violet={dark} />
            </Suspense>
          )}
        </div>
        <div className="hero-foot" data-reveal>
          <p className="hero-live">
            <b><Count value={escrowed} /> test GNOT</b> sits in the vault right now, one coin for each of {plural(live.length, 'live bounty').replace('bountys', 'bounties')}. Drag the wheel, pick a coin.
          </p>
          <div className="hero-actions">
            <a className="button button-outline" href="#bounties" onClick={(e) => { e.preventDefault(); setGroup('open'); document.getElementById('bounties')?.scrollIntoView({ behavior: 'smooth' }); }}>See {plural(open.length, 'open task')}</a>
            <a className="button button-plum" href="#/new">Post a bounty <Icon name="arrow" /></a>
          </div>
        </div>
      </section>

      {!phone && <HackathonBanner />}

      {open.length > 0 && <Ticker items={open} />}

      <Story amount={open[0] ? gnot(open[0].reward) : '10'} />

      {me && move.urgent && <NextMove move={move} />}

      <section className="board" id="bounties">
        <header className="board-head" data-mask>
          <h2><Words text="Bounties" /><sup>{items.length}</sup></h2>
          <Menu className="pop-chip" align="right" label="Sort"
            trigger={<><span>{SORTS.find((x) => x.id === sort)!.label}</span><Chevron /></>}
            items={SORTS.map((x) => ({ key: x.id, label: x.label, hint: x.hint, checked: sort === x.id, onSelect: () => setSort(x.id) }))} />
        </header>
        <div className="filters">
          <div className="tabs" role="tablist" aria-label="Status">
            {GROUPS.map((g) => (
              <button key={g.id} role="tab" aria-selected={group === g.id} className="tab" onClick={() => setGroup(g.id)}>
                {g.label}<span>{items.filter((b) => inGroup(b, g.id)).length}</span>
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Category">
            {CATEGORIES.map((c) => (
              <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => setCategory(category === c.id ? '' : c.id)}>
                <Icon name={c.id} size={15} />{categoryLabel(c.id)}
              </button>
            ))}
          </div>
        </div>
        {list.error && <Notice tone="error">{list.error}</Notice>}
        {list.loading && !list.data ? <Skeleton rows={4} /> : shown.length === 0 ? (
          <Empty title={items.length ? 'Nothing matches' : 'No bounties yet'}>
            <p className="muted">{items.length ? 'Try another status, category or search.' : 'The first funded task will appear here.'}</p>
            {!items.length && <a className="button button-plum" href="#/new">Post the first bounty</a>}
            {items.length > 0 && filtered && <button type="button" className="button button-plum" onClick={clear}>Clear filters</button>}
          </Empty>
        ) : (
          <ul className="rows">{shown.map((b, i) => <Row key={b.id} b={b} order={i} />)}</ul>
        )}
        {!!list.data?.next && <button type="button" className="button button-line older" disabled={waiting} onClick={older}>{waiting ? 'Loading' : 'Show older tasks'}</button>}
      </section>

      {feed.length > 0 && (
        <section className="moves">
          <h2 data-mask><Words text="Latest movements" /></h2>
          <ol className="ledger">
            {feed.slice(0, 6).map((m, i) => (
              <li key={m.key} data-reveal style={{ '--i': i } as CSSProperties}>
                <a href={`#/b/${m.b.id}`}>
                  <time title={stamp(m.at)}>{day(m.at)}</time>
                  <span className="ledger-word">{m.word}</span>
                  <span className="ledger-title">{m.b.title}</span>
                  <span className={m.gain ? 'ledger-value gain' : 'ledger-value'}>{m.value} <small>test GNOT</small></span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function NextMove({ move }: { move: Move }) {
  return (
    <a className={move.urgent ? 'next next-urgent' : 'next'} href={move.href} data-reveal>
      <span className="next-kicker">{move.kicker}</span>
      <strong>{move.title}</strong>
      <span className="next-text">{move.text}</span>
      <span className="button button-plum next-cta">{move.cta} <Icon name="arrow" /></span>
    </a>
  );
}
