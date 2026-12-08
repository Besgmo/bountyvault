// The scroll story: one reward travels from the creator into the vault and out to
// the worker. The page scroll is the timeline; the 3D scene follows it.
import { Suspense, useEffect, useRef, useState } from 'react';
import { StoryScene } from './scenes';

export const STEPS = [
  { who: 'Creator', title: 'Fund first.', text: 'The reward travels with the task in one transaction. The realm holds it, not us.' },
  { who: 'Anyone', title: 'Apply knowing it is there.', text: 'Contributors read the terms and see the locked amount before they spend an evening.' },
  { who: 'Worker', title: 'Do the work. Submit it.', text: 'A link or a hash goes on chain before the deadline. A 48-hour review starts.' },
  { who: 'Rule', title: 'The vault opens.', text: 'Accepted, or 48 hours silent: the worker is paid. Disputed: the arbiter splits it.' },
];

export function Story({ amount = '10' }: { amount?: string }) {
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [view, setView] = useState({ step: 0, locked: false });

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const read = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      const p = still ? 0.55 : room > 0 ? Math.min(1, Math.max(0, -box.top / room)) : 0;
      progress.current = p;
      const step = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
      const locked = p > 0.32 && p < 0.76;
      setView((v) => (v.step === step && v.locked === locked ? v : { step, locked }));
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(frame); };
  }, []);

  return (
    <section className="story" ref={ref} aria-label="How a reward moves">
      <div className="story-stick">
        <ol className="story-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className={i === view.step ? 'on' : i < view.step ? 'past' : ''}>
              <h3><span>{s.title}</span></h3>
              <p><span>{s.text}</span></p>
            </li>
          ))}
        </ol>
        <Suspense fallback={<div className="stage" />}>
          <StoryScene progress={progress} amount={amount} locked={view.locked} />
        </Suspense>
        <div className="story-bar" aria-hidden="true">
          {STEPS.map((s, i) => <i key={s.title} className={i <= view.step ? 'on' : ''} />)}
        </div>
      </div>
    </section>
  );
}
