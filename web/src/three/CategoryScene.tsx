// The category picker's objects: one canvas laid over the cards, each object drawn
// into its card's art slot. The chosen one colours in, lifts and turns once.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { stillness, useDark } from '../motion';
import type { Category } from '../types';
import { categoryObject } from './categories';
import { PLUM, lacquer } from './parts';
import { booted } from '../store';
import { animate, density, paint, shared, studio } from './stage';

const TONES = {
  light: { idle: ['#bfa3e8', '#e3d4fb'], on: ['#8b3dff', PLUM] },
  dark: { idle: ['#6d5885', '#8f7ca6'], on: ['#a866ff', '#eadcff'] },
};
const TURN = 0.7;

export default function CategoryScene({ value }: { value: Category }) {
  const host = useRef<HTMLDivElement>(null);
  const dark = useDark();
  const state = useRef({ value, dark });
  state.current = { value, dark };
  const changed = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = host.current!;
    const grid = el.parentElement!;
    const core = shared();
    const canvas = document.createElement('canvas');
    const output = canvas.getContext('2d');
    if (!core || !output) return;
    el.append(canvas);
    const { scene, release } = studio(core.env);
    const colour = new THREE.Color();
    const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 1000);
    camera.position.z = 400;
    const still = stillness();

    const items = [...grid.querySelectorAll<HTMLElement>('[data-art]')].map((slot) => {
      const id = slot.dataset.art as Category;
      const body = lacquer('#ffffff', 0.28);
      const accent = lacquer('#ffffff', 0.28);
      const holder = new THREE.Group();
      holder.add(categoryObject(id, body, accent));
      scene.add(holder);
      const on = state.current.value === id ? 1 : 0;
      return { id, slot, holder, body, accent, on, turned: TURN, hover: 0, glance: 0, x: 0, y: 0, size: 1 };
    });

    // Shaders are built now, though the screen that holds the picker may not be showing yet.
    core.gl.compile(scene, camera);

    let over: { id: string; x: number; y: number } | null = null;
    let pointer: { x: number } | null = null;
    let chosen = state.current.value;
    let last = 0;

    const draw = (ms: number) => {
      const dt = still ? 0 : Math.min(0.05, Math.max(0, (ms - last) / 1000));
      last = ms;
      const t = ms / 1000;
      const tones = TONES[state.current.dark ? 'dark' : 'light'];
      for (const item of items) {
        const target = state.current.value === item.id ? 1 : 0;
        item.on = still ? target : item.on + (target - item.on) * Math.min(1, dt * 12);
        const pointed = over?.id === item.id ? 1 : 0;
        item.hover += (pointed - item.hover) * Math.min(1, dt * 10);
        item.turned = Math.min(TURN, item.turned + dt);
        const turn = (1 - (1 - item.turned / TURN) ** 3) * Math.PI * 2;
        item.body.color.set(tones.idle[0]!).lerp(colour.set(tones.on[0]!), item.on);
        item.accent.color.set(tones.idle[1]!).lerp(colour.set(tones.on[1]!), item.on);
        const sway = still ? 0 : Math.sin(t * 1.3) * 0.32 * item.on;
        const lookX = over?.id === item.id ? over.x : 0;
        const lookY = over?.id === item.id ? over.y : 0;
        // Every object glances toward the pointer; the one pointed at follows it closely.
        const glance = pointer ? Math.max(-1, Math.min(1, (pointer.x - item.x) / 260)) : 0;
        item.glance += (glance - item.glance) * Math.min(1, dt * 6);
        item.holder.rotation.set(0.2 + lookY * 0.35 * item.hover, -0.42 + turn + sway + lookX * 0.5 * item.hover + item.glance * 0.4 * (1 - item.hover), 0);
        item.holder.position.set(item.x, item.y + item.on * 3 + (still ? 0 : Math.sin(t * 1.9) * 1.3 * item.on), 0);
        item.holder.scale.setScalar(item.size * (0.86 + 0.14 * item.on + 0.05 * item.hover));
      }
      paint(output, scene, camera);
    };

    let seen = false;
    const surface = { canvas, draw, fit: () => layout() };
    const run = () => animate(surface, seen && !still && !document.hidden && booted.get());
    const opened = booted.subscribe(run);

    const layout = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const ratio = density(box.width, box.height);
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      camera.right = box.width;
      camera.bottom = -box.height;
      camera.updateProjectionMatrix();
      for (const item of items) {
        const slot = item.slot.getBoundingClientRect();
        item.x = slot.left - box.left + slot.width / 2;
        item.y = -(slot.top - box.top + slot.height / 2);
        item.size = Math.min(slot.height / 44, slot.width / 50);
      }
      draw(performance.now());
    };

    changed.current = () => {
      if (state.current.value !== chosen) {
        chosen = state.current.value;
        const item = items.find((x) => x.id === chosen);
        if (item && !still) item.turned = 0;
      }
      draw(performance.now());
    };

    const move = (e: PointerEvent) => {
      pointer = e.pointerType === 'mouse' ? { x: e.clientX - el.getBoundingClientRect().left } : null;
      const label = (e.target as HTMLElement).closest('label');
      const art = label?.querySelector<HTMLElement>('[data-art]');
      if (!art || !label || e.pointerType !== 'mouse') { over = null; return; }
      const r = label.getBoundingClientRect();
      over = { id: art.dataset.art!, x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
    };
    const leave = () => { over = null; pointer = null; };
    grid.addEventListener('pointermove', move);
    grid.addEventListener('pointerleave', leave);

    const sizes = new ResizeObserver(layout);
    sizes.observe(grid);
    const sight = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; run(); });
    sight.observe(grid);
    document.addEventListener('visibilitychange', run);
    layout();
    run();
    grid.classList.add('has-3d');

    return () => {
      grid.classList.remove('has-3d');
      grid.removeEventListener('pointermove', move);
      grid.removeEventListener('pointerleave', leave);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', run);
      animate(surface, false);
      opened();
      changed.current = null;
      release();
      canvas.remove();
    };
  }, []);

  useEffect(() => changed.current?.(), [value, dark]);

  return <div className="segments-3d" ref={host} aria-hidden="true" />;
}
