import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { chain } from './chain';
import { CONFIG } from './config';
import { go, useRoute } from './router';
import { Words, useMotion } from './motion';
import { booted, dataVersion, peek, useRead, useStore } from './store';
import type { BountySummary } from './types';
import { HeroScene } from './scenes';
import { Create } from './screens/Create';
import { Detail } from './screens/Detail';
import { How } from './screens/How';
import { Market } from './screens/Market';
import { Mine } from './screens/Mine';
import { TxSheet } from './TxSheet';
import { Icon, Logo, Mark, Notice } from './ui';
import { AccountMenu } from './AccountMenu';
import { BuiltOn } from './Hackathon';
import { land } from './carry';
import { ThemeButton } from './theme';

const NAV = [
  { path: '', label: 'Market' },
  { path: 'mine', label: 'My bounties' },
  { path: 'work', label: 'My work' },
  { path: 'arbitration', label: 'Arbitration' },
  { path: 'how', label: 'How it works' },
];

const TABS = NAV.map((n) => n.path).concat('new');

const DOCK = [
  { path: '', label: 'Home', icon: 'market' },
  { path: 'mine', label: 'Bounties', icon: 'brief' },
  { path: 'new', label: 'Post', icon: 'plus' },
  { path: 'work', label: 'Work', icon: 'check' },
  { path: 'arbitration', label: 'Judge', icon: 'scale' },
];

export function App() {
  const route = useRoute();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const section = route[0] === 'b' ? '' : route[0] ?? '';
  const key = route.join('/');
  const current = route[0] === 'b' ? 'b' : TABS.includes(route[0] ?? '') ? route[0] ?? '' : '';
  const home = current === '';
  useMotion(useStore(booted));

  // Screens stay built once made, so moving between them is instant. The bounty screen
  // holds the one asked for, or the last one seen, and is built ahead with an open one.
  const held = useRef(0);
  if (current === 'b') held.current = Number(route[1]) || 0;
  else if (!held.current) {
    const items = peek<{ items: BountySummary[] }>('list')?.items;
    held.current = (items?.find((b) => b.status === 'Open') ?? items?.[0])?.id ?? 0;
  }

  // Back from a bounty returns to the same place in the list; any other move starts at the top.
  const places = useRef<Record<string, number>>({});
  const shown = useRef(key);
  useEffect(() => {
    const note = () => { places.current[shown.current] = scrollY; };
    addEventListener('scroll', note, { passive: true });
    return () => removeEventListener('scroll', note);
  }, []);
  useLayoutEffect(() => {
    const from = shown.current;
    if (from === key) return;
    shown.current = key;
    scrollTo({ top: from.startsWith('b/') && !key.startsWith('b/') ? places.current[key] ?? 0 : 0, behavior: 'instant' });
    land();
  }, [key]);

  // Typing a search goes to the market and brings the board into view.
  const search = (value: string) => {
    setQuery(value);
    if (route.length) go('/');
    if (value) setTimeout(() => {
      const board = document.getElementById('bounties');
      if (board && board.offsetParent && Math.abs(board.getBoundingClientRect().top - 69) > 120) board.scrollIntoView({ block: 'start' });
    }, 60);
  };

  // One pill slides under the current section.
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = nav.current!;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[aria-current]');
      el.style.setProperty('--x', `${on?.offsetLeft ?? 0}px`);
      el.style.setProperty('--w', `${on?.offsetWidth ?? 0}px`);
    };
    place();
    void document.fonts.ready.then(place);
  }, [section, key]);

  // The dock's pill and the label beside it move together. Where they will end up is worked
  // out from the fixed icon sizes, not read mid-transition, so the pill never lags behind.
  const dock = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = dock.current!;
    const place = () => {
      let x = 6;
      let spot = false;
      for (const link of el.querySelectorAll('a')) {
        const label = link.querySelector('span')!.scrollWidth;
        link.style.setProperty('--label', `${label}px`);
        const plus = link.classList.contains('dock-plus');
        const on = link.hasAttribute('aria-current');
        const width = plus ? 48 : on ? 60 + label : 52;
        if (on) {
          el.style.setProperty('--x', `${x}px`);
          el.style.setProperty('--w', `${width}px`);
          spot = !plus;
        }
        x += width + 2;
      }
      el.classList.toggle('has-spot', spot);
    };
    place();
    void document.fonts.ready.then(place);
    // The dock is not laid out on wide windows, so its labels are measured when it appears.
    const shownUp = new ResizeObserver(place);
    shownUp.observe(el);
    return () => shownUp.disconnect();
  }, [section, key]);

  return (
    <div className={home ? 'app app-home' : 'app'}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <header className="top">
        <a href="#/" aria-label="BountyVault home"><Logo /></a>
        <nav aria-label="Main" ref={nav}>
          {NAV.map((n) => <a key={n.path} href={`#/${n.path}`} aria-current={section === n.path && route[0] !== 'b' ? 'page' : undefined}>{n.label}</a>)}
        </nav>
        <label className={searching ? 'search search-open' : 'search'}>
          <Icon name="search" />
          <span className="sr-only">Search bounties</span>
          <input type="search" value={query} placeholder="Search tasks" onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); setSearching(false); } }} />
        </label>
        <button type="button" className="icon-button search-toggle" aria-label={searching ? 'Close search' : 'Search'} aria-expanded={searching}
          onClick={(e) => {
            if (searching) setQuery('');
            setSearching(!searching);
            const top = e.currentTarget.closest('header');
            setTimeout(() => top?.querySelector<HTMLInputElement>('.search-open input')?.focus(), 0);
          }}><Icon name={searching ? 'close' : 'search'} /></button>
        <ThemeButton />
        <AccountMenu />
        <a className="button button-plum top-post" href="#/new">Post a bounty</a>
      </header>

      <main id="main" tabIndex={-1}>
        {!CONFIG.realm ? (
          <Notice tone="warn">No realm is configured for this build. Set <code>VITE_REALM_PATH</code>, or start the local chain with <code>node scripts/localnet.mjs</code> and run <code>npm run dev</code>.</Notice>
        ) : (
          <>
            <Screen on={current === ''}><Market query={query} onQuery={setQuery} /></Screen>
            <Screen on={current === 'new'}><Create /></Screen>
            <Screen on={current === 'mine'}><Mine view="created" /></Screen>
            <Screen on={current === 'work'}><Mine view="work" /></Screen>
            <Screen on={current === 'arbitration'}><Mine view="arbitration" /></Screen>
            <Screen on={current === 'how'}><How /></Screen>
            {(current === 'b' || held.current > 0) && <Screen on={current === 'b'}><Detail id={held.current} /></Screen>}
          </>
        )}
      </main>

      <Footer />

      <nav className="dock" aria-label="Quick" ref={dock}>
        {DOCK.map((n) => (
          <a key={n.path} href={`#/${n.path}`} className={n.path === 'new' ? 'dock-plus' : undefined} aria-label={n.label}
            aria-current={section === n.path && route[0] !== 'b' ? 'page' : undefined}>
            <Icon name={n.icon} size={n.path === 'new' ? 24 : 20} /><span>{n.label}</span>
          </a>
        ))}
      </nav>
      <TxSheet />
    </div>
  );
}

const Screen = ({ on, children }: { on: boolean; children: ReactNode }) => <div className="view" hidden={!on}>{children}</div>;

function Footer() {
  const stats = useRead('stats', chain.stats);
  // Others act on the chain too: every list on screen is read again now and then.
  useEffect(() => {
    if (!CONFIG.realm) return;
    const t = setInterval(() => document.visibilityState === 'visible' && dataVersion.set((n) => n + 1), 20000);
    return () => clearInterval(t);
  }, []);
  const block = stats.error ? 'node not reached' : stats.data ? stats.data.height.toLocaleString('en-US') : 'connecting';
  return (
    <footer className="foot">
      <div className="foot-grid">
        <section className="foot-block foot-call" data-mask>
          <h2><Words text="Post work that is already paid for." /></h2>
          <div className="foot-actions" data-reveal>
            <a className="button button-plum" href="#/new">Post a bounty <Icon name="arrow" /></a>
            <a className="button button-outline" href="#/how">How money moves</a>
          </div>
          <div className="foot-3d" aria-hidden="true"><Suspense fallback={null}><HeroScene compact /></Suspense></div>
        </section>
        <nav className="foot-block foot-nav" aria-label="Product" data-reveal>
          {NAV.map((n) => <a key={n.path} href={`#/${n.path}`}><span>{n.label}</span><Icon name="arrow" size={28} /></a>)}
        </nav>
        <section className="foot-block foot-chain" data-reveal>
          <p className="foot-label"><i className={stats.error ? 'dot off' : 'dot'} />{CONFIG.demo ? 'Snapshot block of a local test chain' : `Latest block on ${CONFIG.chainName}`}</p>
          <p className="foot-height">{block}</p>
          <div className="foot-realm">
            {CONFIG.realm ? <CopyText value={CONFIG.realm} label="realm path" /> : <span>Not deployed</span>}
            <span>Chain ID {CONFIG.chainId}</span>
          </div>
          <p className="foot-note">{CONFIG.demo && 'A preview with sample data: nothing here is on a public network, and signing is off. '}Test GNOT has no value. The contract is not audited: do not use it with real funds.</p>
        </section>
        <dl className="foot-block foot-rules" data-reveal>
          <div><dt>of the reward is locked when a task is posted</dt><dd>100%</dd></div>
          <div><dt>to review a submission</dt><dd>48h</dd></div>
          <div><dt>for the arbiter to settle a dispute</dt><dd>48h</dd></div>
          <div><dt>admin keys that can take the escrow</dt><dd>0</dd></div>
        </dl>
      </div>
      <BuiltOn />
      <p className="foot-word" aria-hidden="true" data-mask><Mark size="0.82em" /><span><Words text="BountyVault" by="" /></span></p>
    </footer>
  );
}

function CopyText({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="copy-text mono" aria-label={`Copy ${label}`}
      onClick={() => void navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {})}>
      <span>{value}</span>
      <Icon name={copied ? 'check' : 'copy'} size={14} />
    </button>
  );
}
