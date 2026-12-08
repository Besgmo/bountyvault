// One small object per bounty category, in the same lacquer as the vault.
// Each is drawn in a box about 40 units wide, centred on the origin.
import * as THREE from 'three';
import type { Category } from '../types';
import { PAWN_HEIGHT, pawn, rod } from './parts';

function chevrons(body: THREE.Material, accent: THREE.Material) {
  return [
    rod(body, -9, 11.5, -19, 0, 3.7), rod(body, -19, 0, -9, -11.5, 3.7),
    rod(body, 9, 11.5, 19, 0, 3.7), rod(body, 19, 0, 9, -11.5, 3.7),
    rod(accent, 3.6, 14, -3.6, -14, 3.2),
  ];
}

/** A hexagonal pencil, tip down and to the left. */
function pencil(body: THREE.Material, accent: THREE.Material) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    group.add(mesh);
  };
  const wood = new THREE.MeshPhysicalMaterial({ color: '#fbf3ea', roughness: 0.55, flatShading: true });
  const lead = new THREE.MeshPhysicalMaterial({ color: '#2b0436', roughness: 0.4, flatShading: true });
  const paint = (body as THREE.MeshPhysicalMaterial);
  paint.flatShading = true;
  add(new THREE.CylinderGeometry(6.4, 6.4, 23, 6), body, 0);
  add(new THREE.CylinderGeometry(6.4, 2.4, 8, 6), wood, -15.5);
  add(new THREE.CylinderGeometry(2.4, 0.2, 4, 6), lead, -21.5);
  add(new THREE.CylinderGeometry(6.8, 6.8, 4.6, 48), accent, 13.8);
  add(new THREE.TorusGeometry(6.8, 0.55, 12, 48).rotateX(Math.PI / 2), accent, 13.8);
  add(new THREE.CylinderGeometry(6.2, 6.2, 3.2, 48), body, 17.6);
  add(new THREE.SphereGeometry(6.2, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), body, 19.2);
  group.rotation.z = -Math.PI / 4;
  group.scale.set(1.14, 1.06, 1.14);
  return [group];
}

/** A page with its corner folded down. */
function page(material: THREE.Material, fold: THREE.Material | null) {
  const w = 24;
  const h = 31;
  const r = 3.5;
  const cut = fold ? 8 : r;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - cut);
  if (fold) s.lineTo(w / 2 - cut, h / 2);
  else s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 4 }), material);
  if (fold) {
    const flap = new THREE.Shape();
    flap.moveTo(w / 2 - cut, h / 2);
    flap.lineTo(w / 2, h / 2 - cut);
    flap.lineTo(w / 2 - cut, h / 2 - cut);
    const corner = new THREE.Mesh(new THREE.ExtrudeGeometry(flap, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 }), fold);
    corner.position.z = 3.2;
    mesh.add(corner);
  }
  return mesh;
}

function pages(body: THREE.Material, accent: THREE.Material) {
  const behind = page(accent, null);
  behind.position.set(6, 3, -7);
  behind.rotation.z = -0.16;
  const front = page(body, accent);
  front.position.set(-3, -1.5, 0);
  front.rotation.z = 0.06;
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35 });
  [[3, 4], [7, -2], [7, -8]].forEach(([to, y]) => {
    const line = rod(white, -7, y!, to!, y!, 1.35);
    line.position.z = 3.6;
    front.add(line);
  });
  return [behind, front];
}

function people(body: THREE.Material, accent: THREE.Material) {
  const front = pawn(body);
  front.scale.setScalar(1.12);
  front.position.set(-8, -PAWN_HEIGHT * 0.56, 5);
  const back = pawn(accent);
  back.scale.setScalar(0.94);
  back.position.set(11, -PAWN_HEIGHT * 0.47 + 2, -7);
  return [back, front];
}

function spark(body: THREE.Material, accent: THREE.Material) {
  const arms = [90, 30, -30].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return rod(body, Math.cos(a) * 15.5, Math.sin(a) * 15.5, -Math.cos(a) * 15.5, -Math.sin(a) * 15.5, 4);
  });
  const hub = new THREE.Mesh(new THREE.SphereGeometry(6.4, 48, 32), accent);
  return [...arms, hub];
}

const BUILD: Record<Category, (body: THREE.Material, accent: THREE.Material) => THREE.Object3D[]> = {
  dev: chevrons, design: pencil, docs: pages, community: people, other: spark,
};

export function categoryObject(id: Category, body: THREE.Material, accent: THREE.Material) {
  const group = new THREE.Group();
  group.add(...BUILD[id](body, accent));
  return group;
}
