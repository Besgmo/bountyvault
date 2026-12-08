// The hero object: the vault wheel, with one coin in orbit for every bounty that
// holds money right now. Coin size follows the reward. Drag spins the wheel.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { go } from '../router';
import { Mark } from '../ui';
import { PLUM, VIOLET, coin, easeOut, lacquer, vaultWheel } from './parts';
import { play } from './play';
import { createStage } from './stage';

export interface CoinData { id: number; value: string; units: number; title: string; note: string }

const ORBIT = { y: 20, z: 52 };

export default function HeroScene({ coins = [], compact = false, violet = false }: { coins?: CoinData[]; compact?: boolean; violet?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLAnchorElement>(null);
  const data = useRef(coins);
  data.current = coins;
  const bright = useRef(violet);
  bright.current = violet;
  const paint = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  const [hot, setHot] = useState<CoinData | null>(null);
  const signature = coins.map((c) => `${c.id}:${c.value}`).join('|');

  useEffect(() => {
    const el = host.current!;
    const stage = createStage(el, compact ? [52, 52] : [86, 55]);
    if (!stage) { setFailed(true); return; }

    const rig = new THREE.Group();
    const skin = lacquer(PLUM, 0.24);
    paint.current = () => { skin.color.set(bright.current ? VIOLET : PLUM); stage.redraw(); };
    skin.color.set(bright.current ? VIOLET : PLUM);
    const wheel = vaultWheel(skin);
    const hub = compact ? (wheel.getObjectByName('hub') as THREE.Mesh | undefined) : undefined;
    // The footer hub is satin: a flat lacquered face mirrors the room as a white disc.
    if (hub) hub.material = new THREE.MeshPhysicalMaterial({ color: PLUM, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.55 });
    rig.add(wheel);
    stage.scene.add(rig);

    const top = Math.max(1, ...data.current.map((c) => c.units));
    const orbit = data.current.slice(0, 9).map((c) => {
      const mesh = coin(9 + 7 * Math.sqrt(c.units / top), c.value, 'test GNOT');
      mesh.userData = c;
      rig.add(mesh);
      return mesh;
    });

    // The small wheels answer the pointer as one object; the large one also holds the coins.
    const hand = compact ? play(el) : null;
    const pointer = new THREE.Vector2(9, 9);
    const gaze = new THREE.Vector2(); // where the pointer is, from anywhere on the page
    const aim = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    let spin = 0;
    let turn = 0;
    let drag: { x: number; moved: number } | null = null;
    let over: THREE.Object3D | null = null;
    let drift = 0;
    let jump = 1;

    const follow = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      gaze.set(
        Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1)),
        Math.max(-1, Math.min(1, 1 - ((e.clientY - box.top) / box.height) * 2)),
      );
    };
    const locate = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    };
    let touched: THREE.Vector3 | null = null; // where the ray last met a coin
    const pick = () => {
      ray.setFromCamera(pointer, stage.camera);
      // The wheel is in the ray too: a coin behind it cannot be picked through it.
      const first = ray.intersectObjects([wheel, ...orbit], true)[0];
      let hit: THREE.Object3D | null = first?.object ?? null;
      while (hit && !orbit.includes(hit as (typeof orbit)[number])) hit = hit.parent;
      touched = hit ? first!.point : null;
      return hit;
    };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a')) return;
      locate(e);
      drag = { x: e.clientX, moved: 0 };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      locate(e);
      if (!drag) return;
      el.style.cursor = 'grabbing';
      const dx = e.clientX - drag.x;
      drag.x = e.clientX;
      drag.moved += Math.abs(dx);
      spin = -dx * 0.007;
      turn += spin;
    };
    const up = (e: PointerEvent) => {
      if (drag && drag.moved < 6) {
        locate(e);
        const hit = pick();
        if (hit) go(`/b/${(hit.userData as CoinData).id}`);
        else { spin = 0.2; jump = 0; } // a click on the wheel sets it spinning
      }
      drag = null;
      el.style.cursor = over ? 'pointer' : 'grab';
    };
    const leave = () => { if (!drag) pointer.set(9, 9); };
    if (!compact) {
      el.style.cursor = 'grab';
      addEventListener('pointermove', follow, { passive: true });
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', leave);
    }

    // On a short screen the low part of the orbit would pass over the words under it:
    // a coin rides up over each of them instead.
    const words = compact ? [] : [...(el.closest('.hero')?.querySelectorAll<HTMLElement>('.hero-live, .hero-actions') ?? [])];
    const radii = orbit.map((_, i) => 9 + 7 * Math.sqrt(data.current[i]!.units / top));
    const point = new THREE.Vector3();
    const near = new Map<THREE.Object3D, number>();
    const filled = new Map<THREE.Object3D, number>();
    stage.start((t, dt) => {
      const intro = easeOut(t / 1.3);
      const h = hand?.step(dt);
      if (!drag) {
        turn += spin;
        spin *= 0.94;
      }
      jump = Math.min(1, jump + dt / 0.5);
      const hit = orbit.length && pointer.x < 2 && !drag ? pick() : null;
      if (hit !== over) {
        over = hit;
        // The fill starts where the pointer met the coin.
        if (hit && touched) {
          const from = hit.worldToLocal(touched.clone());
          (hit as (typeof orbit)[number]).fill(filled.get(hit) ?? 0, from.x, from.y);
        }
        el.style.cursor = hit ? 'pointer' : 'grab';
        setHot(hit ? (hit.userData as CoinData) : null);
      }
      // The orbit rests while a coin is under the pointer, so it can be clicked.
      if (!over) drift += dt * 0.16;

      // A pointed-at small wheel starts to turn; a drag or a click spins it.
      if (h) turn += dt * 1.1 * h.hover;
      const lift = h ? h.hover * 0.07 + h.pop * 0.12 : Math.sin(jump * Math.PI) * 0.07;
      wheel.rotation.z = -(1 - intro) * 2.2 + scrollY * 0.0035 + turn + drift * 0.35 + (h?.turn ?? 0);
      wheel.scale.setScalar((0.82 + 0.18 * intro) * (1 + lift));
      // In the footer the wheel turns around a keyhole that stays upright, as in the mark.
      if (hub) hub.rotation.z = -wheel.rotation.z;
      aim.x += ((h ? h.x * 2.2 : gaze.x) - aim.x) * Math.min(1, dt * 5);
      aim.y += ((h ? -h.y * 2.2 : gaze.y) - aim.y) * Math.min(1, dt * 5);
      rig.rotation.set(-0.12 - aim.y * (compact ? 0.3 : 0.2), (compact ? -0.22 + Math.sin(t * 0.6) * 0.14 : -0.34) + aim.x * (compact ? 0.42 : 0.3), 0);

      // The arc is as wide as the canvas allows.
      const visible = stage.camera.position.z * Math.tan((stage.camera.fov * Math.PI) / 360) * stage.camera.aspect;
      const wide = Math.max(68, Math.min(190, visible - 24));
      const frame = words.length ? el.getBoundingClientRect() : null;
      const keep = frame ? words.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.left - frame.left, right: box.right - frame.left, top: box.top - frame.top };
      }) : [];
      orbit.forEach((mesh, i) => {
        const a = (i / orbit.length) * Math.PI * 2 + drift + turn * 0.4 + scrollY * 0.0012;
        const out = easeOut((t - 0.25 - i * 0.07) / 1.1);
        const reach = 0.35 + 0.65 * out;
        mesh.position.set(Math.cos(a) * wide * reach, -Math.sin(a) * ORBIT.y * reach + Math.sin(t * 1.1 + i * 1.7) * 1.4, Math.sin(a) * ORBIT.z * reach);
        if (keep.length) {
          rig.updateWorldMatrix(true, false);
          mesh.getWorldPosition(point);
          const perUnit = el.clientHeight / (2 * Math.tan((stage.camera.fov * Math.PI) / 360) * stage.camera.position.distanceTo(point));
          point.project(stage.camera);
          const x = ((point.x + 1) / 2) * el.clientWidth;
          const y = ((1 - point.y) / 2) * el.clientHeight;
          const r = radii[i]! * perUnit;
          const rise = Math.max(0, ...keep.map((box) => {
            const k = 1 - Math.min(1, Math.max(0, box.left - x - r, x - r - box.right) / 110);
            return (y - (box.top - r - 8)) * k * k * (3 - 2 * k);
          }));
          mesh.position.y += rise / perUnit;
        }
        // A coin the pointer comes close to turns to face it and grows a little.
        mesh.getWorldPosition(point).project(stage.camera);
        const gap = pointer.x < 2 ? Math.hypot((point.x - pointer.x) * stage.camera.aspect, point.y - pointer.y) : 9;
        const close = (near.get(mesh) ?? 0) + (Math.max(0, 1 - gap / 0.5) - (near.get(mesh) ?? 0)) * Math.min(1, dt * 8);
        near.set(mesh, close);
        mesh.rotation.set(
          Math.sin(t * 0.7 + i) * 0.14 * (1 - close),
          (Math.cos(a) * 0.62 + 0.34) * (1 - close),
          Math.sin(t * 0.5 + i * 2) * 0.08 * (1 - close),
        );
        mesh.scale.setScalar((0.6 + 0.4 * out) * (1 + close * 0.1 + (mesh === over ? 0.08 : 0)));
        const level = (filled.get(mesh) ?? 0) + ((mesh === over ? 1 : 0) - (filled.get(mesh) ?? 0)) * Math.min(1, dt * 6.5);
        filled.set(mesh, level);
        mesh.fill(level);
        mesh.visible = out > 0;
      });

      if (over && tip.current) {
        over.getWorldPosition(point).project(stage.camera);
        const x = ((point.x + 1) / 2) * el.clientWidth;
        const y = ((1 - point.y) / 2) * el.clientHeight;
        const half = tip.current.offsetWidth / 2;
        tip.current.style.transform = `translate(${Math.min(el.clientWidth - half, Math.max(half, x)) - half}px, ${Math.max(0, y - 96)}px)`;
      }
    });

    return () => {
      hand?.dispose();
      removeEventListener('pointermove', follow);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave);
      paint.current = null;
      stage.dispose();
    };
  }, [signature, compact]);

  useEffect(() => paint.current?.(), [violet]);

  return (
    <div className={compact ? 'scene scene-compact' : 'scene'} ref={host}>
      {failed && <Mark size="80%" />}
      {hot && (
        <a ref={tip} className="coin-tip" href={`#/b/${hot.id}`}>
          <strong>{hot.title}</strong>
          <span>{hot.value} test GNOT · {hot.note}</span>
        </a>
      )}
    </div>
  );
}
