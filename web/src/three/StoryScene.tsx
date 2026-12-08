// The scroll story in 3D: a coin goes into the vault, the wheel locks it, the work
// arrives, the door opens and the coin goes to the worker. Scroll is the timeline.
import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { useMedia } from '../motion';
import { Mark } from '../ui';
import { ACCENT, LILAC, PLUM, VIOLET, coin, keyhole, lacquer, pawn, slab, span, vaultWheel } from './parts';
import { createStage } from './stage';

const END = 104;

// Where everything stands: in a row on a wide window; on a phone as a tall diagonal,
// the creator above, the vault large in the middle, the worker below.
const WIDE = {
  half: [138, 64] as [number, number], lift: 0.16, vault: 1, people: 1,
  creator: [-END, -34], worker: [END, -34], give: [-END, 24], take: [END, 24], work: [END, -6],
  labels: [[-END, -57], [0, -55], [END, -57]],
};
const TALL: typeof WIDE = {
  half: [76, 114], lift: 0.1, vault: 1.2, people: 1.16,
  creator: [-58, 62], worker: [58, -88], give: [-6, 86], take: [4, -78], work: [52, -40],
  labels: [[-61, 49], [46, 70], [58, -105]],
};

/** The submission: a small white sheet with a few lines on it. */
function sheet() {
  const w = 22;
  const h = 28;
  const r = 3;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 4 }), lacquer('#ffffff', 0.4));
  const ink = lacquer(VIOLET, 0.4);
  [[13, 8], [13, 3], [13, -2], [8, -7]].forEach(([width, y]) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(width!, 1.8, 0.8), ink);
    line.position.set(-6.5 + width! / 2, y!, 2.4);
    body.add(line);
  });
  return body;
}

/** A podium, a pawn and a small stack of coins; `top` is the coin that moves. */
function person(x: number, skin: THREE.Material, side: -1 | 1) {
  const group = new THREE.Group();
  group.position.set(x, -34, 0);
  const podium = new THREE.Mesh(slab(27, 8, 2.4), lacquer('#3d1252', 0.3));
  podium.rotation.x = -Math.PI / 2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(24.4, 0.7, 12, 96), lacquer(VIOLET, 0.3));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 4.1;
  group.add(podium, lip);

  const figure = pawn(skin);
  const stand = new THREE.Group();
  stand.position.set(side * 9, 4, -3);
  stand.add(figure);
  group.add(stand);

  const piece = new THREE.CylinderGeometry(7.4, 7.4, 2.4, 48);
  const metal = new THREE.MeshPhysicalMaterial({ color: '#eee4ff', metalness: 0.62, roughness: 0.3, clearcoat: 0.6 });
  let top = new THREE.Mesh(piece, metal);
  for (let i = 0; i < 5; i++) {
    top = new THREE.Mesh(piece, metal);
    top.position.set(-side * 10 + Math.sin(i * 2.4) * 0.9, 5.3 + i * 2.7, 6 + Math.cos(i * 1.7) * 0.9);
    group.add(top);
  }
  return { group, pawn: figure, top };
}

export default function StoryScene({ progress, amount, locked }: { progress: RefObject<number>; amount: string; locked: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const [failed, setFailed] = useState(false);
  const tall = useMedia('(max-width: 760px)');

  useEffect(() => {
    const el = host.current!;
    const at = tall ? TALL : WIDE;
    const stage = createStage(el, at.half, at.lift);
    if (!stage) { setFailed(true); return; }
    const world = new THREE.Group();
    const safe = new THREE.Group(); // the vault itself
    safe.scale.setScalar(at.vault);
    world.add(safe);
    stage.scene.add(world);

    // On a phone, rings with beads running on them fill the height around the vault.
    const orbits = (tall ? [[72, 0.34], [94, 0.2], [118, 0.11]] : []).map(([r, opacity], i) => {
      const orbit = new THREE.Group();
      const skin = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: opacity! });
      orbit.add(new THREE.Mesh(new THREE.TorusGeometry(r!, 0.5, 8, 180), skin));
      for (let k = 0; k <= i; k++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(2.2 - i * 0.35, 24, 16), lacquer(k % 2 ? VIOLET : LILAC, 0.25));
        const a = (k / (i + 1)) * Math.PI * 2 + i * 1.9;
        bead.position.set(Math.cos(a) * r!, Math.sin(a) * r!, 0);
        orbit.add(bead);
      }
      orbit.position.z = -30;
      world.add(orbit);
      return { orbit, skin, opacity: opacity!, turn: (i % 2 ? -1 : 1) * (0.16 - i * 0.035) };
    });

    // The payout: a handful of small coins thrown up from the worker's side.
    const chip = new THREE.CylinderGeometry(3.4, 3.4, 1.1, 28).rotateX(Math.PI / 2);
    const silver = new THREE.MeshPhysicalMaterial({ color: ACCENT, metalness: 0.34, roughness: 0.3, clearcoat: 0.8 });
    const burst = Array.from({ length: 16 }, () => {
      const piece = new THREE.Mesh(chip, silver);
      piece.visible = false;
      world.add(piece);
      return piece;
    });
    let thrown = -9;
    let armed = true;

    // Vault: a thick ring with a dark back, and a door hinged on its right.
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 46, 0, Math.PI * 2, false);
    const bore = new THREE.Path();
    bore.absarc(0, 0, 36, 0, Math.PI * 2, true);
    ringShape.holes.push(bore);
    const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape, { depth: 18, bevelEnabled: true, bevelThickness: 2.4, bevelSize: 2.4, bevelSegments: 6, curveSegments: 96 }), lacquer(VIOLET, 0.26));
    ring.position.z = -18;
    const back = new THREE.Mesh(slab(37, 4, 0.8), lacquer('#12001a', 0.55));
    back.position.z = -17;
    safe.add(ring, back);
    const bolt = new THREE.SphereGeometry(2.1, 24, 16);
    const boltMaterial = lacquer(LILAC, 0.25);
    for (let i = 0; i < 12; i++) {
      const head = new THREE.Mesh(bolt, boltMaterial);
      const a = (i / 12) * Math.PI * 2;
      head.position.set(Math.cos(a) * 41, Math.sin(a) * 41, 2.4);
      safe.add(head);
    }

    const hinge = new THREE.Group();
    hinge.position.set(35, 0, 4);
    const door = new THREE.Group();
    door.position.x = -35;
    door.add(new THREE.Mesh(slab(35, 8, 1.6, keyhole(0.9)), lacquer(LILAC, 0.28)));
    const wheel = vaultWheel(lacquer(PLUM, 0.24));
    wheel.scale.setScalar(0.62);
    wheel.position.z = 8.6;
    door.add(wheel);
    hinge.add(door);
    safe.add(hinge);

    const money = coin(21, amount, 'test GNOT', ACCENT); // the reward the story follows
    const work = sheet();
    world.add(money, work);

    // The two people: each on a podium, beside their own stack of coins.
    const creator = person(-END, lacquer(VIOLET, 0.26), -1);
    const worker = person(END, lacquer('#f4ecff', 0.3), 1);
    creator.group.position.set(at.creator[0]!, at.creator[1]!, 0);
    worker.group.position.set(at.worker[0]!, at.worker[1]!, 0);
    creator.group.scale.setScalar(at.people);
    worker.group.scale.setScalar(at.people);
    world.add(creator.group, worker.group);

    const aim = new THREE.Vector2();
    const target = new THREE.Vector2();
    const move = (e: PointerEvent) => target.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    addEventListener('pointermove', move, { passive: true });
    // Pointing at a figure makes it hop; at the coin, spin; at the vault, twitch its wheel.
    const things: THREE.Object3D[] = [creator.pawn, worker.pawn, money, door];
    const poked = things.map(() => -9);
    const ray = new THREE.Raycaster();
    const spot = new THREE.Vector2();
    let under = -1;
    let clock = 0;
    const touch = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      spot.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
      ray.setFromCamera(spot, stage.camera);
      const hit = things.findIndex((thing) => ray.intersectObject(thing, true).length > 0);
      const again = e.type === 'pointerdown';
      if (hit >= 0 && (hit !== under || again) && clock - poked[hit]! > 0.7) poked[hit] = clock;
      under = hit;
      el.style.cursor = hit >= 0 ? 'pointer' : '';
    };
    const away = () => { under = -1; el.style.cursor = ''; };
    el.addEventListener('pointermove', touch, { passive: true });
    el.addEventListener('pointerdown', touch, { passive: true });
    el.addEventListener('pointerleave', away);
    /** 0 to 1 and back over a little more than half a second after a thing was touched. */
    const jolt = (i: number) => { const k = (clock - poked[i]!) / 0.6; return k < 1 ? Math.sin(Math.max(0, k) * Math.PI) : 0; };
    const turned = (i: number) => { const k = Math.min(1, Math.max(0, (clock - poked[i]!) / 0.7)); return (1 - (1 - k) ** 3) * Math.PI * 2; };

    const point = new THREE.Vector3();
    let p = progress.current;

    stage.start((t, dt) => {
      clock = t;
      p += (progress.current - p) * (dt ? Math.min(1, dt * 8) : 1);
      aim.lerp(target, Math.min(1, dt * 4));
      world.rotation.set(aim.y * 0.06, aim.x * 0.12 - 0.14, 0);

      const open = span(p, 0.02, 0.11) - span(p, 0.25, 0.33) + span(p, 0.75, 0.83) - span(p, 0.95, 1);
      hinge.rotation.y = open * 1.85;
      // Locking turns one way, unlocking the other.
      wheel.rotation.z = span(p, 0.31, 0.43) * Math.PI * 2.5 + span(p, 0.6, 0.66) * 0.5 - span(p, 0.68, 0.8) * Math.PI * 2.5 + p * 0.6 + jolt(3) * 0.9;

      const enter = span(p, 0.1, 0.26);
      const leave = span(p, 0.8, 0.95);
      const bob = Math.sin(t * 1.4) * 1.6 * (1 - enter + leave);
      // In: an arc over the lip of the vault. Out: forward, in front of the open door.
      const inArc = Math.sin(enter * Math.PI);
      const outArc = Math.sin(leave * Math.PI);
      money.position.set(
        at.give[0]! * (1 - enter) + at.take[0]! * leave,
        bob + at.give[1]! * (1 - enter) + at.take[1]! * leave + inArc * 6,
        6 * (1 - enter + leave) + inArc * 34 + outArc * 86,
      );
      // One turn about the upright axis each way: both faces are printed, so it reads.
      money.rotation.set(0, (enter + leave) * Math.PI * 2 + Math.sin(t * 0.8) * 0.16 * (1 - enter + leave) + turned(2), 0);
      // Once the door is shut the keyhole looks into the dark.
      money.visible = !(enter === 1 && leave === 0 && open < 0.02);
      money.scale.setScalar(1 - 0.24 * (1 - enter) - 0.24 * leave);

      // The work comes from the worker's side, touches the door and is taken in.
      const come = span(p, 0.44, 0.6);
      const gone = span(p, 0.66, 0.74);
      work.position.set(
        at.work[0]! * (1 - come) + 24 * at.vault * come,
        at.work[1]! * (1 - come) - 6 * at.vault * come + Math.sin(come * Math.PI) * 20 + Math.sin(t * 1.7) * 1.2,
        22 - gone * 16,
      );
      work.rotation.set(0, -0.35, (1 - come) * -0.5 + 0.12);
      work.scale.setScalar(0.6 + 0.4 * span(p, 0.42, 0.5) - 0.4 * gone);
      work.visible = p > 0.42 && p < 0.73;

      // The creator hops as the reward leaves; the worker jumps when it lands.
      creator.pawn.position.y = Math.abs(Math.sin(span(p, 0.1, 0.2) * Math.PI)) * 9 + jolt(0) * 9;
      const paid = span(p, 0.92, 1);
      worker.pawn.position.y = Math.abs(Math.sin(paid * Math.PI * 2)) * 11 + jolt(1) * 9;
      creator.top.visible = enter < 0.02;
      worker.top.visible = leave > 0.98;
      creator.pawn.rotation.z = Math.sin(t * 1.3) * 0.03;
      worker.pawn.rotation.z = Math.sin(t * 1.3 + 2) * 0.03;

      // The rings turn, and swell once as the wheel locks.
      const pulse = Math.sin(span(p, 0.3, 0.46) * Math.PI);
      orbits.forEach((o, i) => {
        o.orbit.rotation.z = t * o.turn + p * (i % 2 ? -3 : 3);
        o.orbit.scale.setScalar(1 + pulse * (0.05 + i * 0.015) + Math.sin(t * 1.2 - i) * 0.008);
        o.skin.opacity = o.opacity * (1 + pulse * 1.6);
      });
      // Once, as the reward lands: scrolling back arms it again.
      if (armed && p > 0.93) { thrown = t; armed = false; }
      if (p < 0.86) armed = true;
      const since = (t - thrown) / 1.5;
      burst.forEach((piece, i) => {
        piece.visible = since >= 0 && since < 1;
        if (!piece.visible) return;
        const side = (i / (burst.length - 1)) * 2 - 1;
        const lift = 52 + (i % 5) * 9;
        piece.position.set(at.take[0]! + side * 46 * since, at.take[1]! + lift * since * (2 - 2.5 * since), 30 + (i % 3) * 14);
        piece.rotation.set(since * 7 + i, since * 9 + i * 2, 0);
        piece.scale.setScalar(Math.min(1, (1 - since) * 3));
      });

      at.labels.forEach(([x, y], i) => {
        const label = labels.current[i];
        if (!label) return;
        point.set(x!, y!, 0).project(stage.camera);
        label.style.transform = `translate(calc(${((point.x + 1) / 2) * el.clientWidth}px - 50%), ${Math.min(el.clientHeight - 22, ((1 - point.y) / 2) * el.clientHeight)}px)`;
      });
    });

    return () => {
      removeEventListener('pointermove', move);
      el.removeEventListener('pointermove', touch);
      el.removeEventListener('pointerdown', touch);
      el.removeEventListener('pointerleave', away);
      stage.dispose();
    };
  }, [amount, progress, tall]);

  return (
    <div className="stage" ref={host}>
      {failed ? <Mark size={160} /> : ['Creator', locked ? 'Locked in the realm' : 'Vault', 'Worker'].map((word, i) => (
        <span key={i} className="stage-label" ref={(node) => { labels.current[i] = node; }}>{word}</span>
      ))}
    </div>
  );
}
