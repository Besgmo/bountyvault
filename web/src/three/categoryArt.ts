// Still pictures of the category objects, drawn once, for small tiles in lists.
import * as THREE from 'three';
import { CATEGORIES, type Category } from '../types';
import { categoryObject } from './categories';
import { lacquer } from './parts';
import { paint, shared, studio } from './stage';

// Sharp enough for the largest tile, the one at the head of a bounty page, on a dense screen.
const SIZE = 448;
let cache: Record<string, string> | null = null;

export function categoryArt() {
  if (cache) return cache;
  cache = {};
  const core = shared();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const target = canvas.getContext('2d');
  if (!core || !target) return cache;
  const { scene, release } = studio(core.env);
  const camera = new THREE.OrthographicCamera(-23, 23, 23, -23, 1, 1000);
  camera.position.z = 400;
  for (const { id } of CATEGORIES) {
    const object = categoryObject(id as Category, lacquer('#9a52ff', 0.28), lacquer('#d9b8ff', 0.28));
    object.rotation.set(0.2, -0.42, 0);
    scene.add(object);
    paint(target, scene, camera);
    cache[id] = canvas.toDataURL();
    object.traverse((node) => (node as THREE.Mesh).geometry?.dispose());
    scene.remove(object);
  }
  release();
  return cache;
}
