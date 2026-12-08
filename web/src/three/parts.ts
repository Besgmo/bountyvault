// The 3D objects: the vault wheel (the logo's own geometry), slabs and coins.
// Units are the mark's units: hub radius 20, knobs at 41.5.
import * as THREE from 'three';

export const PLUM = '#2b0436';
export const VIOLET = '#a866ff';
export const LILAC = '#d9b8ff';
/** The one accent, warm yellow: the action that moves money, and the coin in hand. */
export const ACCENT = '#ffd91f';

export const lacquer = (color: string, roughness = 0.3) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0.06, clearcoat: 1, clearcoatRoughness: 0.2 });

/** A rounded stroke between two points in the plane facing the camera. */
export function rod(material: THREE.Material, x1: number, y1: number, x2: number, y2: number, radius: number) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.hypot(x2 - x1, y2 - y1), 12, 32), material);
  mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
  mesh.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
  return mesh;
}

export const PAWN_HEIGHT = 32.8;
const PAWN_OUTLINE = [[0, 0], [10, 0], [10.6, 1.8], [8.8, 3.4], [5.4, 5.6], [3.9, 13], [3.6, 16.4], [6.4, 17.8], [6.4, 19], [3, 20.2], [0, 20.4]];

/** The game piece that stands for a person, on y = 0. */
export function pawn(material: THREE.Material) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.LatheGeometry(PAWN_OUTLINE.map(([r, y]) => new THREE.Vector2(r, y)), 64), material);
  const head = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 32), material);
  head.position.y = 25.8;
  group.add(body, head);
  return group;
}

/** The keyhole of the mark, y up. */
export function keyhole(s = 1) {
  const path = new THREE.Path();
  path.moveTo(2.6 * s, -2.4 * s);
  path.lineTo(5 * s, -11 * s);
  path.lineTo(-5 * s, -11 * s);
  path.lineTo(-2.6 * s, -2.4 * s);
  path.absarc(0, 3 * s, 6 * s, 4.264, -1.122, true);
  return path;
}

/** A round slab with bevelled edges, centred on the origin, facing the camera. */
export function slab(radius: number, depth: number, bevel: number, hole?: THREE.Path) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius - bevel, 0, Math.PI * 2, false);
  if (hole) shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 80,
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  return geometry;
}

export function vaultWheel(material: THREE.Material) {
  const wheel = new THREE.Group();
  const hub = new THREE.Mesh(slab(20, 13, 1.8, keyhole(1.18)), material);
  hub.name = 'hub';
  wheel.add(hub);
  for (const [radius, tube, z] of [[15.4, 0.8, 6.6], [18.6, 0.5, 6.4]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 16, 96), material);
    ring.position.z = z;
    wheel.add(ring);
  }
  const rod = new THREE.CylinderGeometry(3.9, 4.4, 24, 48);
  const knob = new THREE.SphereGeometry(7.2, 48, 32);
  const collar = new THREE.TorusGeometry(4.6, 1.15, 16, 48);
  const screw = new THREE.SphereGeometry(1.05, 20, 12);
  for (let i = 0; i < 8; i++) {
    const arm = new THREE.Group();
    const bar = new THREE.Mesh(rod, material);
    bar.position.y = 29.5;
    const end = new THREE.Mesh(knob, material);
    end.position.y = 41.5;
    arm.add(bar, end);
    for (const y of [21.4, 34.4]) {
      const ring = new THREE.Mesh(collar, material);
      ring.position.y = y;
      ring.rotation.x = Math.PI / 2;
      arm.add(ring);
    }
    const head = new THREE.Mesh(screw, material);
    head.position.set(Math.sin(Math.PI / 8) * 17, Math.cos(Math.PI / 8) * 17, 6.6);
    wheel.add(head);
    arm.rotation.z = (i * Math.PI) / 4;
    wheel.add(arm);
  }
  return wheel;
}

/** Print for a coin face: the amount and its unit, drawn with the interface font. */
function print(top: string, bottom: string, ink: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = () => {
    const c = canvas.getContext('2d')!;
    c.clearRect(0, 0, 512, 512);
    c.fillStyle = ink;
    c.textAlign = 'center';
    // beads around the rim, then the keyhole of the mark above the amount
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      c.beginPath();
      c.arc(256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228, 5, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.arc(256, 100, 20, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(247, 108);
    c.lineTo(265, 108);
    c.lineTo(274, 140);
    c.lineTo(238, 140);
    c.fill();
    let size = 200;
    const font = () => { c.font = `600 ${size}px "Geist Variable", system-ui, sans-serif`; };
    for (font(); c.measureText(top).width > 340 && size > 90; font()) size -= 10;
    c.fillText(top, 256, 276 + size * 0.28);
    c.font = '600 50px "Geist Variable", system-ui, sans-serif';
    c.fillText(bottom, 256, 428);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts.load('600 100px "Geist Variable"').then(draw);
  const set = (nextTop: string, nextBottom: string) => { top = nextTop; bottom = nextBottom; draw(); };
  return { texture, set };
}

/** The splash of the buttons, on metal: the accent spreads from `uFrom` with a rippled edge. */
function pourable(material: THREE.Material, radius: number) {
  const uniforms = { uFill: { value: 0 }, uFrom: { value: new THREE.Vector2() }, uAccent: { value: new THREE.Color(ACCENT) }, uRadius: { value: radius } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCoin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoin = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCoin;\nuniform float uFill;\nuniform vec2 uFrom;\nuniform vec3 uAccent;\nuniform float uRadius;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 away = vCoin - uFrom;
        float ripple = 1.0 + 0.11 * sin(atan(away.y, away.x) * 6.0 + uFill * 11.0) * (1.0 - uFill);
        float edge = uFill * (uRadius + length(uFrom)) * 1.22 * ripple;
        if (uFill > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, 1.0 - smoothstep(edge - 0.35, edge + 0.35, length(away)));`);
  };
  return (amount: number, x?: number, y?: number) => {
    uniforms.uFill.value = amount;
    if (x !== undefined && y !== undefined) uniforms.uFrom.value.set(x, y);
  };
}

export function coin(radius: number, top: string, bottom: string, body = '#fbf8ff', ink = '#2b0436') {
  const height = radius * 0.2;
  const metal = new THREE.MeshPhysicalMaterial({ color: body, roughness: 0.28, metalness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const fill = pourable(metal, radius);
  const geometry = new THREE.CylinderGeometry(radius * 0.985, radius * 0.985, height * 0.82, 96);
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, metal);

  // The milled edge: a band whose radius steps in and out.
  const band = new THREE.CylinderGeometry(radius, radius, height * 0.62, 384, 1, true).toNonIndexed();
  const at = band.attributes.position!;
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i));
    const k = Math.sin(a * 96) > 0 ? 1.012 : 0.988;
    at.setX(i, at.getX(i) * k);
    at.setZ(i, at.getZ(i) * k);
  }
  band.computeVertexNormals();
  band.rotateX(Math.PI / 2);
  mesh.add(new THREE.Mesh(band, metal));

  const label = print(top, bottom, ink);
  const faceMaterial = new THREE.MeshBasicMaterial({ map: label.texture, transparent: true, toneMapped: false });
  for (const side of [1, -1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.93, radius * 0.05, 20, 128), metal);
    rim.position.z = side * height * 0.41;
    mesh.add(rim);
    const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.87, 96), faceMaterial);
    face.position.z = side * (height * 0.41 + 0.12);
    if (side < 0) face.rotation.y = Math.PI;
    mesh.add(face);
  }
  return Object.assign(mesh, { print: label.set, fill });
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Eased progress of p between a and b. */
export const span = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};
export const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 4;
