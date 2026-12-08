// Records the demo video's scenes from the running app: real transactions on the local test
// chain, signed with its dev keys. Needs the dev server (port 4730) and a local chain.
//   node video/record.mjs            all scenes
//   node video/record.mjs 02-problem 03-flow    only these (they must not depend on earlier ones)
// Frames and their timing go to video/build/scenes/<id>; assemble.mjs makes the film.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(process.env.PLAYWRIGHT_FROM || join(process.env.APPDATA, 'npm/node_modules/playwright/package.json'));
const { chromium } = require('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.APP_URL || 'http://localhost:4730/';
// 1440 x 744 CSS pixels at 4:3 scale = 1920 x 992 frames; assemble.mjs adds a caption band.
const WIDTH = 1440, HEIGHT = 744, SCALE = 4 / 3;
const only = process.argv.slice(2);
const wanted = (id) => !only.length || only.includes(id);
const length = (id) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(here, 'build', 'voice', `${id}.mp3`)]).toString());

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', `--force-device-scale-factor=${SCALE}`, `--window-size=${WIDTH + 32},${HEIGHT + 102}`],
});
const context = await browser.newContext({ viewport: null, colorScheme: 'light' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

// A drawn pointer, title cards and the phone, above everything (also above the signing sheet).
await page.addInitScript(() => {
  if (window !== window.top) return;
  const build = () => {
    const layer = document.createElement('div');
    layer.id = 'rec';
    layer.popover = 'manual';
    layer.innerHTML = `<style>
      #rec { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: hidden; pointer-events: none; }
      #rec::backdrop { background: transparent; }
      #rec-card { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 22px; padding: 0 80px; text-align: center; background: #a866ff; color: #23002c; opacity: 0; transition: opacity 420ms ease; font-family: 'Geist Variable', sans-serif; }
      #rec-card.on { opacity: 1; }
      #rec-card img { width: 112px; height: 112px; }
      #rec-card h1 { margin: 0; font-family: Display, sans-serif; font-stretch: 68%; font-weight: 760; font-size: 190px; line-height: .86; }
      #rec-card p { margin: 0; font-size: 34px; line-height: 1.3; }
      #rec-card small { font-size: 20px; opacity: .75; }
      #rec-card > * { animation: rec-rise 720ms cubic-bezier(.23,1,.32,1) backwards; }
      #rec-card > :nth-child(2) { animation-delay: 90ms; } #rec-card > :nth-child(3) { animation-delay: 180ms; } #rec-card > :nth-child(4) { animation-delay: 270ms; }
      @keyframes rec-rise { from { opacity: 0; transform: translateY(34px); } }
      #rec-card.tech { grid-template-columns: minmax(0, 640px) auto; place-content: center; justify-content: center; align-items: center; justify-items: start; column-gap: 110px; text-align: left; background: #1a0221; color: #fff; }
      #rec-card.tech h1 { font-size: 108px; }
      #rec-card.tech ul { margin: 30px 0 0; padding: 0; list-style: none; display: grid; gap: 14px; font-size: 25px; }
      #rec-card.tech li b { color: #ffe234; font-weight: 650; }
      #rec-card.tech code { font-family: 'Geist Mono Variable', monospace; font-size: 15px; opacity: .65; display: block; margin-top: 30px; }
      #rec-phone { width: 390px; height: 844px; zoom: .78; border: 0; border-radius: 46px; box-shadow: 0 0 0 12px #3a1b46; background: #a866ff; }
      #rec-cursor { position: absolute; left: 0; top: 0; width: 30px; height: 30px; filter: drop-shadow(0 3px 6px rgb(23 5 29 / .35)); transform: translate(-60px, -60px); }
      .rec-tap { position: absolute; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 0 2px #23002c; animation: rec-tap 460ms ease-out forwards; }
      @keyframes rec-tap { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.15); opacity: 0; } }
    </style><div id="rec-card"></div>
    <svg id="rec-cursor" viewBox="0 0 30 30"><path d="M3 2l21 11.4-9.3 1.9-4.6 8.4z" fill="#fff" stroke="#23002c" stroke-width="2" stroke-linejoin="round"/></svg>`;
    document.documentElement.append(layer);
    layer.showPopover();
    const cursor = layer.querySelector('#rec-cursor');
    addEventListener('mousemove', (e) => { cursor.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 2}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const tap = document.createElement('div');
      tap.className = 'rec-tap';
      tap.style.left = `${e.clientX}px`;
      tap.style.top = `${e.clientY}px`;
      layer.insertBefore(tap, cursor);
      setTimeout(() => tap.remove(), 500);
    }, true);
    // A modal sheet enters the top layer above us: step back in front of it.
    new MutationObserver(() => { layer.hidePopover(); layer.showPopover(); })
      .observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', build);
  else build();
});

const cdp = await context.newCDPSession(page);
let frames = null;
cdp.on('Page.screencastFrame', (f) => {
  frames?.push([f.metadata.timestamp, f.data]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});

const wait = (ms) => page.waitForTimeout(ms);
const view = () => page.locator('.view:not([hidden])');
/** The row of an open dropdown whose label begins with this account's name (initials sit in the avatar before it). */
const option = (name) => page.locator('.pop-panel [role="menuitemradio"]').filter({ has: page.locator('.item-text', { hasText: new RegExp(`^${name}`) }) }).first();
let pointer = { x: WIDTH * 0.5, y: HEIGHT * 0.9 };

/** Moves the pointer like a hand: eased, on a slight arc. `until` may stop it early. */
async function glide(x, y, ms = 650, until) {
  const from = { ...pointer };
  const bow = Math.min(60, Math.hypot(x - from.x, y - from.y) * 0.08);
  const started = Date.now();
  // by the clock, not by step count: recording makes each move slow, and a glide must not stretch
  for (let i = 1, t = 0; t < 1; i++) {
    t = Math.min(1, (Date.now() - started + 16) / ms);
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    pointer = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e - Math.sin(e * Math.PI) * bow };
    await page.mouse.move(pointer.x, pointer.y);
    if (until && i % 3 === 0 && (await until())) return true;
    await wait(8);
  }
  return false;
}

/** Eased page scroll, run inside the page so every frame moves. */
const scrollTo = (y, ms = 700) => page.evaluate(([to, time]) => new Promise((done) => {
  const from = scrollY, started = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - started) / time);
    window.scrollTo(0, from + (to - from) * (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2));
    if (t < 1) requestAnimationFrame(tick); else done();
  };
  requestAnimationFrame(tick);
}), [y, ms]);

/** The element's box once it has stopped moving. Cards slide in on entrance, some after a
 *  delay during which they stand still, so their animations are waited out first. */
async function settled(target) {
  const waited = await target.evaluate((el) => {
    const moving = document.getAnimations().filter((a) => a.timeline === document.timeline && a.playState !== 'finished'
      && a.effect?.target?.contains(el) && a.effect.getComputedTiming().endTime !== Infinity);
    const started = performance.now();
    return Promise.race([
      Promise.all(moving.map((a) => a.finished.catch(() => {}))),
      new Promise((done) => setTimeout(done, 1800)),
    ]).then(() => ({ ms: Math.round(performance.now() - started), moving: moving.map((a) => `${a.animationName || a.transitionProperty}:${a.playState}`) }));
  });
  if (process.env.REC_DEBUG && waited.ms > 200) console.log('waited', waited.ms, waited.moving.join(' '));
  let box = await target.boundingBox();
  for (let i = 0; i < 25; i++) {
    await wait(90);
    const next = await target.boundingBox();
    if (Math.abs(next.x - box.x) < 0.5 && Math.abs(next.y - box.y) < 0.5) return next;
    box = next;
  }
  return box;
}

/** Brings an element into the comfortable middle of the screen, then returns its box. */
async function bring(target) {
  await target.waitFor({ state: 'visible', timeout: 20000 });
  const inSheet = await target.evaluate((el) => !!el.closest('dialog, .pop-panel, .top, .dock'));
  let box = await settled(target);
  if (!inSheet && (box.y < 110 || box.y + box.height > HEIGHT - 70)) {
    await scrollTo((await page.evaluate(() => scrollY)) + box.y + box.height / 2 - HEIGHT * 0.52, 650);
    box = await settled(target);
  }
  return box;
}

let clock = Date.now();
const trace = (label) => { if (process.env.REC_DEBUG) console.log('t', ((Date.now() - clock) / 1000).toFixed(2), label); };

async function click(target, { ms = 420, at = 0.5 } = {}) {
  trace('seek');
  const box = await bring(target);
  trace('found');
  await glide(box.x + box.width * at, box.y + box.height * 0.55, ms);
  await wait(80);
  trace('press');
  await page.mouse.down();
  await wait(60);
  await page.mouse.up();
  await wait(60);
}

async function write(target, text, by = 2) {
  await click(target, { at: 0.2 });
  // a click that lands beside the field would send the typing to the page, which scrolls it
  if (!(await target.evaluate((el) => el === document.activeElement))) await target.focus();
  await page.keyboard.press('Control+A');
  // a few characters at a time: each keystroke costs a recorded frame or two
  for (let i = 0; i < text.length; i += by) {
    await page.keyboard.insertText(text.slice(i, i + by));
    await wait(8);
  }
  await wait(150);
}

async function account(name) {
  await click(page.locator('.top .pop-account .pop-trigger'));
  await wait(220);
  await click(option(name), { ms: 450 });
  await wait(450);
}

/** The signing sheet: let it be read, sign, show the block and hash, close. */
async function sign({ read = 900, seen = 1100, shown, signing, confirmed } = {}) {
  const sheet = page.locator('dialog[open]');
  await sheet.waitFor({ timeout: 15000 });
  trace('sheet');
  shown?.();
  await wait(read);
  await click(sheet.getByRole('button', { name: 'Sign with the test key' }));
  signing?.();
  await sheet.locator('.sheet-done').waitFor({ timeout: 40000 });
  trace('confirmed');
  confirmed?.();
  await wait(seen);
  const hash = await sheet.locator('.sheet-done dd').nth(1).innerText();
  await click(sheet.locator('.sheet-done .button'));
  await sheet.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  await wait(200);
  trace('closed');
  return hash;
}

const card = (html, kind = '') => page.evaluate(([body, extra]) => {
  const el = document.querySelector('#rec-card');
  el.className = extra;
  el.innerHTML = body;
  requestAnimationFrame(() => el.classList.add('on'));
}, [html, kind]);
const uncard = () => page.evaluate(() => document.querySelector('#rec-card').classList.remove('on'));
const parkPointer = async () => { pointer = { x: WIDTH * 0.5, y: HEIGHT + 40 }; await page.mouse.move(WIDTH - 1, HEIGHT - 1); await page.evaluate(() => { document.querySelector('#rec-cursor').style.transform = 'translate(-60px, -60px)'; }); };

/** When each cued sentence of the running scene may start, in seconds: { sentence: time }. */
let cues = {};
const cue = (sentence) => { cues[sentence] = (Date.now() - clock) / 1000; };
/** Where each sentence starts in the scene's narration file. */
const starts = (id) => [...readFileSync(join(here, 'build', 'voice', `${id}.srt`), 'utf8').matchAll(/^(\d+):(\d+):(\d+),(\d+) -->/gm)]
  .map(([, h, m, s, ms]) => h * 3600 + m * 60 + Number(s) + ms / 1000);

/** Records `act`, long enough for its narration, cued sentences included, plus a breath. */
async function scene(id, act) {
  if (!wanted(id)) return;
  const said = starts(id);
  let least = length(id) + 0.9;
  cues = {};
  frames = [];
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const started = Date.now() / 1000;
  clock = Date.now();
  await act();
  for (const [sentence, at] of Object.entries(cues)) least = Math.max(least, at + length(id) - said[sentence - 1] + 0.9);
  const spare = least - (Date.now() / 1000 - started);
  if (spare > 0) await wait(spare * 1000);
  const ended = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  const taken = frames;
  frames = null;
  const dir = join(here, 'build', 'scenes', id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // The first frames can carry the time of an old paint, seconds before the scene began:
  // keep every time inside the scene, or the picture lags behind the narration.
  const times = taken.map(([at]) => Math.min(ended, Math.max(started, at)));
  times[0] = started;
  const list = ['ffconcat version 1.0'];
  taken.forEach(([, data], i) => {
    const name = `f${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, name), Buffer.from(data, 'base64'));
    const next = i + 1 < taken.length ? times[i + 1] : ended;
    list.push(`file ${name}`, `duration ${Math.max(0.001, next - times[i]).toFixed(4)}`);
  });
  list.push(`file f${String(taken.length - 1).padStart(5, '0')}.jpg`);
  writeFileSync(join(dir, 'frames.txt'), list.join('\n'));
  writeFileSync(join(dir, 'cues.json'), JSON.stringify(cues));
  console.log(id, `${(ended - started).toFixed(1)}s`, `${taken.length} frames`, `(narration ${length(id).toFixed(1)}s)`);
}

const mark = `<img src="${BASE}mark.svg" alt="">`;
const ready = () => page.waitForSelector('.view:not([hidden]) .hack', { timeout: 60000 });
const home = async () => {
  await page.goto(`${BASE}#/`);
  await ready();
  await wait(2500);
  console.log('frame area', await page.evaluate(() => `${innerWidth}x${innerHeight} @${devicePixelRatio.toFixed(3)}`));
};

await home();
await parkPointer();

await card(`${mark}<h1>BountyVault</h1><p>Paid before the work starts.</p>`);
await wait(900);
await scene('01-title', async () => {
  await card(`${mark}<h1>BountyVault</h1><p>Paid before the work starts.</p>`);
  await wait(length('01-title') * 1000 + 100);
  await uncard();
});
await uncard();
await wait(600);

await scene('02-problem', async () => {
  const tip = () => page.locator('.coin-tip').count();
  const stage = await page.locator('.hero-object .scene').boundingBox();
  const row = stage.y + stage.height * 0.55;
  pointer = { x: WIDTH * 0.62, y: HEIGHT * 0.93 };
  await wait(1800);
  await glide(WIDTH * 0.93, row, 900);
  const found = await glide(WIDTH * 0.62, row + 20, 3200, tip);
  if (found) await wait(2200);
  await glide(WIDTH * 0.08, row + 40, 3000);
  const again = await glide(WIDTH * 0.36, row, 2400, tip);
  if (again) await wait(1500);
  // turn the wheel
  await glide(WIDTH * 0.5, stage.y + stage.height * 0.3, 600);
  await page.mouse.down();
  await glide(WIDTH * 0.64, stage.y + stage.height * 0.34, 800);
  await page.mouse.up();
});

await parkPointer();
if (wanted('03-flow')) {
  await page.evaluate(() => {
    const s = document.querySelector('.view:not([hidden]) .story');
    window.scrollTo(0, s.getBoundingClientRect().top + scrollY);
  });
  await wait(1500);
}
await scene('03-flow', () => page.evaluate((total) => new Promise((done) => {
  const s = document.querySelector('.view:not([hidden]) .story');
  const top = s.getBoundingClientRect().top + scrollY;
  const run = s.offsetHeight - innerHeight;
  // [seconds, share of the story], following the sentences of the narration
  const keys = [[0, 0], [1.2, 0.03], [3.8, 0.17], [5.2, 0.3], [7.2, 0.4], [10.6, 0.47], [13.2, 0.66], [15, 0.74], [17.4, 0.97], [total, 1]];
  const started = performance.now();
  const tick = (now) => {
    const t = (now - started) / 1000;
    const i = Math.max(1, keys.findIndex(([at]) => at >= t));
    const [[a, p], [b, q]] = [keys[i - 1], keys[i]];
    const k = Math.min(1, Math.max(0, (t - a) / (b - a || 1)));
    window.scrollTo(0, top + run * (p + (q - p) * k * k * (3 - 2 * k)));
    if (t < total) requestAnimationFrame(tick); else done();
  };
  requestAnimationFrame(tick);
}), length('03-flow') + 0.9));

let bounty = '';
if (wanted('04-create')) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(800);
  await account('creator');
  await parkPointer();
  pointer = { x: WIDTH * 0.7, y: HEIGHT * 0.4 };
}
await scene('04-create', async () => {
  await click(page.locator('.top-post'));
  await view().locator('form').waitFor();
  await wait(250);
  await write(view().getByPlaceholder('Document every exported function of the orchard realm'), 'Add a dark theme to the docs site');
  await click(view().locator('label.segment', { hasText: 'Design' }));
  await write(view().locator('textarea'), 'Accepted when every page has a dark theme with readable contrast.', 3);
  await write(view().locator('.form-row input').first(), '12', 1);
  cue(3);
  await click(view().getByRole('button', { name: 'Choose a test account as arbiter' }));
  await wait(250);
  await click(option('arbiter'), { ms: 450 });
  await click(view().locator('label.check input'));
  await click(view().getByRole('button', { name: /Review and fund/ }));
  console.log('create', await sign({ read: 4300, seen: 1500, shown: () => cue(4), signing: () => cue(5) }));
  await page.waitForURL(/#\/b\/\d+/, { timeout: 20000 });
  bounty = page.url().split('#/b/')[1];
  await scrollTo(0, 500);
  await wait(600);
});

await scene('05-apply', async () => {
  await account('worker');
  cue(2);
  await write(view().locator('textarea').first(), 'I have built dark themes for two docs sites. Three days.', 3);
  await click(view().getByRole('button', { name: 'Apply', exact: true }));
  console.log('apply', await sign({ read: 600, seen: 700, signing: () => cue(3) }));
});

await scene('06-assign', async () => {
  await account('creator');
  await click(view().getByRole('button', { name: 'Assign', exact: true }));
  console.log('assign', await sign({ read: 600, seen: 1800, signing: () => cue(2), confirmed: () => cue(3) }));
});

await scene('07-submit', async () => {
  await account('worker');
  await write(view().getByPlaceholder('https://github.com/you/repo/pull/12'), 'https://example.com/docs/pull/42', 3);
  await click(view().getByRole('button', { name: 'Submit work' }));
  console.log('submit', await sign({ read: 600, seen: 700, signing: () => cue(2) }));
});

await scene('08-pay', async () => {
  await account('creator');
  await click(view().getByRole('button', { name: /Accept and pay/ }));
  console.log('approve', await sign({ read: 900, seen: 2000 }));
  await scrollTo(0, 600);
  await wait(1200);
  const history = view().getByRole('heading', { name: /History/ });
  const box = await history.boundingBox();
  cue(3);
  await scrollTo((await page.evaluate(() => scrollY)) + box.y - 140, 1100);
  await wait(1400);
});
if (bounty) console.log('demo bounty #', bounty);

// The dispute: the bounty the arbiter already split, then the rules that finish it without anyone.
const SPLIT = process.env.SETTLED_BOUNTY || '2';
const row = (text) => view().getByText(text, { exact: false }).first();
const top = async (locator, gap, ms = 0) => {
  const y = (await locator.boundingBox()).y + (await page.evaluate(() => scrollY)) - gap;
  if (ms) await scrollTo(y, ms); else await page.evaluate((to) => window.scrollTo(0, to), y);
};
const point = async (locator, share = 0.3, ms = 700) => {
  const box = await settled(locator);
  await glide(box.x + box.width * share, box.y + box.height * 0.6, ms);
};
if (wanted('09-dispute')) {
  await parkPointer();
  await page.evaluate((id) => { location.hash = `#/b/${id}`; }, SPLIT);
  await view().getByRole('heading', { name: /History/ }).waitFor();
  await wait(1800);
  pointer = { x: WIDTH * 0.8, y: HEIGHT * 0.8 };
}
await scene('09-dispute', async () => {
  await wait(900);
  await top(row('Task and acceptance criteria'), 110, 1500);
  await wait(700);
  await point(row('decision'), 0.4);
  await wait(1700);
  cue(2);
  await page.evaluate(() => { location.hash = '#/how'; });
  const rules = row('Every way a bounty can end');
  await rules.waitFor();
  await top(rules, 110);
  await wait(500);
  await point(row('Dispute: the arbiter does not decide in time'), 0.7);
  await wait(1800);
  cue(3);
  await point(row('48 hours pass with no acceptance'), 0.7);
  await wait(2200);
  cue(4);
  await top(row('Check it yourself'), 150, 1200);
  await point(row('Escrow account'), 0.8);
});

if (wanted('10-tech')) {
  await parkPointer();
  const pkg = (await (await page.request.get(`${BASE}__dev/state`)).json()).pkg;
  await card(`<div><h1>A realm<br>written in Gno</h1><ul>
      <li><b>21</b> realm tests pass</li>
      <li><b>29 of 29</b> end-to-end checks on a local chain</li>
      <li><b>No admin key</b> can move the escrow</li>
      <li>Desktop and phone from one web app</li></ul><code>${pkg}</code></div>
      <iframe id="rec-phone" src="${BASE}#/"></iframe>`, 'tech');
  await page.waitForFunction(() => document.querySelector('#rec-phone')?.contentDocument?.querySelector('.view:not([hidden]) .hack'), null, { timeout: 60000 });
  await wait(2000);
}
await scene('10-tech', async () => {
  await wait(1800);
  await page.evaluate((seconds) => new Promise((done) => {
    const inner = document.querySelector('#rec-phone').contentWindow;
    const started = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - started) / (seconds * 1000));
      inner.scrollTo(0, 1250 * (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  }), length('10-tech') - 1.4);
});

if (wanted('11-end')) {
  await uncard();
  await wait(500);
  await parkPointer();
}
await scene('11-end', async () => {
  await card(`${mark}<h1>BountyVault</h1><p>Our entry in the Gnome Tavern Hackathon on Gno.land.<br>Next stop: the Onyx testnet.</p><small>This demo runs on a local test chain. Test GNOT has no value.</small>`);
});

console.log('page errors:', errors);
await browser.close();
