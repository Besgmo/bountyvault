// One reward as an object: a coin that turns slowly, leans toward the pointer and
// spins once whenever its amount changes.
import { useEffect, useRef, useState } from 'react';
import { coin, easeOut } from './parts';
import { play } from './play';
import { createStage } from './stage';

export default function CoinScene({ value, unit = 'test GNOT' }: { value: string; unit?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const text = useRef({ value, unit, changed: 0 });
  const apply = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current!;
    const stage = createStage(el, [46, 46]);
    if (!stage) { setFailed(true); return; }
    const piece = coin(38, text.current.value, text.current.unit);
    stage.scene.add(piece);

    let now = 0;
    let flip = -10;
    let wait = 0;
    apply.current = () => {
      piece.print(text.current.value, text.current.unit);
      stage.redraw();
      clearTimeout(wait);
      wait = window.setTimeout(() => { flip = now; }, 420);
    };

    const hand = play(el, true);

    stage.start((t, dt) => {
      now = t;
      const intro = easeOut(t / 1.1);
      const nudge = Math.sin(Math.min(1, Math.max(0, (t - flip) / 0.6)) * Math.PI);
      const h = hand.step(dt);
      piece.rotation.set(h.y * 0.45 - 0.08, (1 - intro) * -Math.PI + nudge * 0.55 + Math.sin(t * 0.8) * 0.3 + h.x * 0.55 + h.turn, Math.sin(t * 0.55) * 0.05);
      piece.position.y = Math.sin(t * 1.1) * 1.6 + h.pop * 3;
      piece.scale.setScalar((0.8 + 0.2 * intro) * (1 + h.hover * 0.06 + h.pop * 0.08));
      piece.fill(h.hover, h.x * 24, -h.y * 24);
    });

    return () => {
      hand.dispose();
      clearTimeout(wait);
      apply.current = null;
      stage.dispose();
    };
  }, []);

  useEffect(() => {
    if (text.current.value === value && text.current.unit === unit) return;
    text.current = { value, unit, changed: Date.now() };
    apply.current?.();
  }, [value, unit]);

  return <div className="scene scene-coin" ref={host}>{failed && <b>{value}</b>}</div>;
}
