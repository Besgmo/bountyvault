// Everything a screen needs is fetched and built before the app is shown, so that
// nothing waits afterwards. The preloader itself is in index.html.
import { chain } from './chain';
import { mineKey, readList, readMine, type View } from './reads';
import { CategoryScene, CoinScene, HeroScene, ObjectScene, StoryScene, loadArt } from './scenes';
import { booted, load, peek } from './store';
import type { BountySummary } from './types';
import { txStore, walletStore } from './wallet';

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Lights the preloader's spokes up to this share of the work. */
export function progress(share: number) {
  document.querySelectorAll('#boot .boot-spoke').forEach((spoke, i) => spoke.classList.toggle('on', share * 8 >= i + 0.5));
}

const detail = (id: number) => Promise.all([
  load(`bounty-${id}`, () => chain.bounty(id)),
  load(`apps-${id}`, () => chain.applications(id)),
  load(`log-${id}`, () => chain.activity(id)),
]);

const mine = () => {
  const wallet = walletStore.get();
  const me = wallet.phase === 'ready' ? wallet.address : '';
  return Promise.all((['created', 'work', 'arbitration'] as View[]).map((view) => load(mineKey(view, me), () => readMine(view, me))));
};

/** Runs the jobs, moving the preloader from one share to the other. A silent node cannot hold the app back. */
async function stretch(jobs: Promise<unknown>[], from: number, to: number) {
  let done = 0;
  const counted = jobs.map((job) => job.catch(() => {}).then(() => progress(from + ((to - from) * ++done) / jobs.length)));
  await Promise.race([Promise.all(counted), sleep(6000)]);
}

export async function warmUp() {
  progress(0.05);
  await stretch([
    HeroScene.preload(), StoryScene.preload(), CoinScene.preload(), CategoryScene.preload(), ObjectScene.preload(),
    document.fonts.load('760 64px Display'),
    document.fonts.load('500 16px "Geist Variable"'),
    document.fonts.load('500 12px "Geist Mono Variable"'),
    load('stats', chain.stats),
    load('list', () => readList(1)),
  ], 0.1, 0.6);
  const items = peek<{ items: BountySummary[] }>('list')?.items ?? [];
  await stretch([loadArt(), mine(), ...items.slice(0, 24).map((b) => detail(b.id))], 0.6, 0.85);

  // Later on: another account's lists, and any bounty not read yet, as soon as a link is pointed at.
  walletStore.subscribe(() => void mine());
  // A bounty just funded is read before its screen is asked for.
  txStore.subscribe(() => {
    const tx = txStore.get();
    if (tx.phase === 'confirmed' && tx.intent?.func === 'CreateBounty' && tx.result) void detail(Number(tx.result));
  });
  const ahead = (e: Event) => {
    const link = (e.target as Element).closest?.('a[href^="#/b/"]');
    if (link) void detail(Number(link.getAttribute('href')!.slice(4)));
  };
  addEventListener('pointerover', ahead, { passive: true });
  addEventListener('focusin', ahead);
}

/** Waits for the built screens to draw, then opens the preloader. */
export async function open() {
  progress(0.9);
  // A background tab draws no frames and slows its timers, and no one is watching: no waits there.
  if (!document.hidden) {
    // Two frames for the built screens, then long enough to read as a loader and not a flash.
    await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), sleep(400)]);
    progress(1);
    await sleep(Math.max(180, 900 - performance.now()));
  }
  progress(1);
  console.debug(`BountyVault ready in ${Math.round(performance.now())} ms`);
  const cover = document.getElementById('boot');
  document.documentElement.classList.remove('booting');
  booted.set(true);
  if (!cover) return;
  cover.classList.add('open');
  setTimeout(() => cover.remove(), 800);
}
