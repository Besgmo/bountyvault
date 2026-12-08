// The hover fill of every .button: colour splashes in from the point where the cursor
// entered, spreads with a wobbling edge and a few stray drops running ahead, and drains back
// into the point where the cursor left. A copy of the label rides on the fill, so the words
// change colour exactly where the edge passes. Colours come from --pour / --pour-ink.
import { stillness } from './motion';

type Splash = {
  fill: HTMLSpanElement;
  /** centre of the splash, and where it is heading */
  x: number; y: number; tx: number; ty: number;
  /** spread 0..1, its speed, and the side it is moving to */
  s: number; v: number; goal: 0 | 1;
  phase: number; frame: number; last: number;
};

const POINTS = 72;
/** length of one ripple along the edge, px */
const WAVE = 34;
const live = new Map<HTMLElement, Splash>();
const n = (value: number) => value.toFixed(1);

function outline(w: number, h: number, p: Splash): string {
  const reach = Math.max(Math.hypot(p.x, p.y), Math.hypot(w - p.x, p.y), Math.hypot(p.x, h - p.y), Math.hypot(w - p.x, h - p.y));
  const radius = Math.max(0, p.s) * reach * 1.14;
  // The edge ripples while it travels and settles as it arrives. The points crowd on the side
  // the fill is travelling to, which is the only part of the circle the button shows.
  const swell = Math.min(h * 0.15, 3 + Math.abs(p.v) * 2.1) * Math.max(0, 1 - Math.max(0, p.s - 0.72) * 3.2);
  const toward = p.x < w / 2 ? 0 : Math.PI;
  const points = Array.from({ length: POINTS }, (_, i) => {
    const t = (i / POINTS) * 2 - 1;
    const turn = Math.PI * Math.sign(t) * Math.abs(t) ** 1.6;
    const along = turn * radius * ((Math.PI * 2) / WAVE);
    const r = Math.max(0, radius + Math.min(swell, radius * 0.3) * (0.7 * Math.sin(along + p.phase) + 0.3 * Math.sin(along * 1.7 - p.phase * 1.4)));
    return [p.x + Math.cos(toward + turn) * r, p.y + Math.sin(toward + turn) * r] as const;
  });
  const at = (i: number) => points[(i + POINTS) % POINTS]!;
  let d = `M${n(at(0)[0])} ${n(at(0)[1])}`;
  for (let i = 0; i < POINTS; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  d += 'Z';
  if (p.goal === 1 && p.s > 0.03 && p.s < 0.66) {
    const size = Math.sin((p.s / 0.66) * Math.PI) * Math.min(8, h * 0.13);
    [-0.34, 0.27, -0.04].forEach((spread, i) => {
      const distance = radius * (1.34 + i * 0.16) + 6;
      const x = p.x + Math.cos(toward + spread) * distance;
      const y = p.y + Math.sin(toward + spread) * distance;
      const r = size * (1 - i * 0.2);
      d += `M${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x + r)} ${n(y)}Z`;
    });
  }
  return d;
}

function drop(el: HTMLElement) {
  const p = live.get(el);
  if (!p) return;
  cancelAnimationFrame(p.frame);
  p.fill.remove();
  live.delete(el);
}

function step(el: HTMLElement, p: Splash, now: number) {
  const dt = Math.min(0.032, Math.max(0.001, (now - p.last) / 1000));
  p.last = now;
  const [stiff, damp] = p.goal ? [105, 17] : [190, 27];
  p.v += (stiff * (p.goal - p.s) - damp * p.v) * dt;
  p.s += p.v * dt;
  p.x += (p.tx - p.x) * Math.min(1, dt * 13);
  p.y += (p.ty - p.y) * Math.min(1, dt * 13);
  p.phase += dt * 13;
  p.frame = 0;
  if (!p.fill.isConnected || (p.goal === 0 && p.s < 0.015)) return drop(el);
  if (p.goal === 1 && p.s > 0.99 && Math.abs(p.v) < 0.12) { p.fill.style.clipPath = 'none'; return; }
  p.fill.style.clipPath = `path('${outline(el.offsetWidth, el.offsetHeight, p)}')`;
  p.frame = requestAnimationFrame((t) => step(el, p, t));
}

function run(el: HTMLElement, p: Splash) {
  if (p.frame) return;
  p.last = performance.now();
  p.frame = requestAnimationFrame((t) => step(el, p, t));
}

const point = (el: HTMLElement, e: PointerEvent) => {
  const box = el.getBoundingClientRect();
  return [Math.min(box.width, Math.max(0, e.clientX - box.left)), Math.min(box.height, Math.max(0, e.clientY - box.top))] as const;
};

function enter(el: HTMLElement, e: PointerEvent) {
  const [x, y] = point(el, e);
  let p = live.get(el);
  if (!p || !p.fill.isConnected) {
    drop(el);
    el.querySelector(':scope > .pour')?.remove();
    const fill = document.createElement('span');
    fill.className = 'pour';
    fill.setAttribute('aria-hidden', 'true');
    for (const node of el.childNodes) fill.append(node.cloneNode(true));
    fill.style.clipPath = "path('M0 0Z')";
    el.append(fill);
    p = { fill, x, y, tx: x, ty: y, s: 0, v: 0, goal: 1, phase: x, frame: 0, last: 0 };
    live.set(el, p);
  }
  p.goal = 1;
  p.tx = x;
  p.ty = y;
  if (stillness()) { p.fill.style.clipPath = 'none'; return; }
  run(el, p);
}

function leave(el: HTMLElement, e: PointerEvent) {
  const p = live.get(el);
  if (!p) return;
  if (stillness()) return drop(el);
  const [x, y] = point(el, e);
  p.goal = 0;
  p.tx = x;
  p.ty = y;
  // While it is full the centre can move unseen, so it drains into the way out.
  if (p.s > 0.98) { p.x = x; p.y = y; }
  run(el, p);
}

const button = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('.button') : null);

/** Wires the fill to every .button on the page, present and future. */
export function pour() {
  addEventListener('pointerover', (e) => {
    const el = button(e.target);
    if (!el || e.pointerType === 'touch' || el.matches(':disabled') || (e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) return;
    enter(el, e);
  });
  addEventListener('pointerout', (e) => {
    const el = button(e.target);
    if (!el || e.pointerType === 'touch' || (e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) return;
    leave(el, e);
  });
  // A finger gets the same splash, from the spot it tapped.
  addEventListener('pointerdown', (e) => {
    const el = button(e.target);
    if (!el || e.pointerType !== 'touch' || el.matches(':disabled')) return;
    enter(el, e);
    setTimeout(() => leave(el, e), 460);
  }, { passive: true });
  // Screens stay built: nothing may keep its fill for the next visit.
  addEventListener('hashchange', () => [...live.keys()].forEach(drop));
}
