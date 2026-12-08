// One WebGL context draws every 3D scene on the page: a scene is rendered into it and
// copied onto that scene's own canvas. One context, one lighting environment and one set
// of shaders instead of one of each per scene, which is what made the first load stall.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { booted } from '../store';

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  start(frame: (t: number, dt: number) => void): void;
  /** Draws one frame now, for a change made while the loop is stopped. */
  redraw(): void;
  dispose(): void;
}

/** A canvas on the page with its own way of drawing the next frame. */
export interface Surface { canvas: HTMLCanvasElement; draw(ms: number): void; fit(): void }

let engine: { gl: THREE.WebGLRenderer; env: THREE.Texture } | null | undefined;

export function shared() {
  if (engine !== undefined) return engine;
  try {
    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    gl.setPixelRatio(1); // sizes below are already in device pixels
    gl.toneMapping = THREE.NeutralToneMapping;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    gl.setScissorTest(true);
    engine = { gl, env };
  } catch {
    engine = null;
  }
  return engine;
}

// Lowered a step when frames keep arriving late, so a slow machine stays smooth.
let quality = 1;
/** Device pixels per CSS pixel for a canvas this big: sharp, but never more than two million pixels. */
export const density = (w: number, h: number) => Math.min(devicePixelRatio, 2, Math.sqrt(2_000_000 / (w * h))) * quality;

/** Renders a scene at the size of the target canvas and copies it there. */
export function paint(target: CanvasRenderingContext2D, scene: THREE.Scene, camera: THREE.Camera) {
  const { gl } = engine!;
  const { width: w, height: h } = target.canvas;
  if (!w || !h) return;
  const buffer = gl.domElement;
  if (buffer.width < w || buffer.height < h) gl.setSize(Math.max(buffer.width, w), Math.max(buffer.height, h), false);
  gl.setViewport(0, 0, w, h);
  gl.setScissor(0, 0, w, h);
  gl.render(scene, camera);
  target.globalCompositeOperation = 'copy';
  target.drawImage(buffer, 0, buffer.height - h, w, h, 0, 0, w, h);
}

// One loop for every scene that is on screen.
const moving = new Set<Surface>();
let handle = 0;
let before = 0;
let frames = 0;
let late = 0;

function loop(ms: number) {
  const gap = ms - before;
  before = ms;
  if (gap < 200) {
    frames++;
    if (gap > 24) late++;
  }
  if (frames >= 120) {
    if (late > 45 && quality > 0.65) {
      quality *= 0.8;
      moving.forEach((s) => s.fit());
    }
    frames = late = 0;
  }
  // The shared buffer is as large as the largest scene now moving, no larger.
  let w = 1;
  let h = 1;
  moving.forEach(({ canvas }) => { w = Math.max(w, canvas.width); h = Math.max(h, canvas.height); });
  const { gl } = engine!;
  if (gl.domElement.width !== w || gl.domElement.height !== h) gl.setSize(w, h, false);
  moving.forEach((s) => s.draw(ms));
  handle = moving.size ? requestAnimationFrame(loop) : 0;
}

export function animate(surface: Surface, on: boolean) {
  if (on) moving.add(surface);
  else moving.delete(surface);
  if (moving.size && !handle) handle = requestAnimationFrame(loop);
}

/** The shared lighting in a new scene. `release` frees what the scene holds. */
export function studio(environment: THREE.Texture) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight('#ffffff', 1.7);
  key.position.set(-140, 180, 220);
  const rim = new THREE.DirectionalLight('#d9b8ff', 1.5);
  rim.position.set(200, -40, -90);
  scene.add(key, rim);

  const release = () => {
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    });
  };
  return { scene, release };
}

/** One scene in its host element, its camera always fitting the given half-width and half-height. */
export function createStage(host: HTMLElement, half: [number, number], lift = 0): Stage | null {
  const core = shared();
  const canvas = document.createElement('canvas');
  const target = canvas.getContext('2d');
  if (!core || !target) return null;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const { scene, release } = studio(core.env);

  const camera = new THREE.PerspectiveCamera(24, 1, 10, 3000);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tick: ((t: number, dt: number) => void) | null = null;
  let seen = false;
  let began = 0;
  let last = 0;

  const draw = (ms: number) => {
    if (!began) began = ms;
    const t = (ms - began) / 1000;
    const dt = Math.min(0.05, Math.max(0, t - last));
    last = t;
    tick?.(still ? 10 : t, still ? 0 : dt);
    paint(target, scene, camera);
  };

  const fit = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const ratio = density(w, h);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(half[1] / tan, half[0] / (tan * camera.aspect));
    camera.position.set(0, distance * lift, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (tick) draw(performance.now());
  };

  const surface: Surface = { canvas, draw, fit };
  // A stage built behind the preloader draws one frame, and plays its entrance once the page is open.
  const run = () => animate(surface, !!tick && seen && !still && !document.hidden && booted.get());
  const opened = booted.subscribe(() => { began = 0; last = 0; run(); });

  const sizes = new ResizeObserver(fit);
  sizes.observe(host);
  const sight = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; run(); });
  sight.observe(host);
  document.addEventListener('visibilitychange', run);
  fit();

  return {
    scene, camera,
    redraw() { if (tick) draw(performance.now()); },
    start(frame) {
      tick = frame;
      draw(performance.now());
      run();
    },
    dispose() {
      animate(surface, false);
      sizes.disconnect();
      sight.disconnect();
      opened();
      document.removeEventListener('visibilitychange', run);
      release();
      canvas.remove();
    },
  };
}
