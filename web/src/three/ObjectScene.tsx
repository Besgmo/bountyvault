// The category object at the head of a bounty, live: it starts in the pose of its still
// picture, so the one that flew in from the list simply comes to life.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Category } from '../types';
import { categoryObject } from './categories';
import { lacquer } from './parts';
import { play } from './play';
import { createStage } from './stage';

export default function ObjectScene({ category }: { category: Category }) {
  const host = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = host.current!;
    const stage = createStage(el, [23, 23]);
    if (!stage) return;
    const holder = new THREE.Group();
    holder.add(categoryObject(category, lacquer('#9a52ff', 0.28), lacquer('#d9b8ff', 0.28)));
    stage.scene.add(holder);
    const hand = play(el, true);

    stage.start((t, dt) => {
      const h = hand.step(dt);
      const awake = Math.min(1, t / 1.4);
      holder.rotation.set(0.2 + h.y * 0.5, -0.42 + h.x * 0.8 + Math.sin(t * 0.9) * 0.22 * awake + h.turn, 0);
      holder.position.y = Math.sin(t * 1.5) * 1.2 * awake + h.pop * 2.4;
      holder.scale.setScalar(1 + h.hover * 0.07 + h.pop * 0.12);
    });

    return () => {
      hand.dispose();
      stage.dispose();
    };
  }, [category]);

  return <span className="scene object-live" ref={host} />;
}
