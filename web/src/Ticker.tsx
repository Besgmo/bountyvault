// Open bounties on a running line. Scrolling the page pushes it faster, in the
// direction of the scroll; hovering holds it still so an item can be opened.
import { useEffect, useRef } from 'react';
import { gnot, plural } from './format';
import { stillness } from './motion';
import { categoryLabel, type BountySummary } from './types';
import { Mark } from './ui';

export function Ticker({ items }: { items: BountySummary[] }) {
  const run = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = run.current!;
    if (stillness()) return;
    let x = 0;
    let push = 0;
    let way = 1;
    let held = false;
    let lastY = scrollY;
    let last = 0;
    let frame = 0;
    let half = 0;
    const hold = () => { held = true; };
    const free = () => { held = false; };
    el.addEventListener('pointerenter', hold);
    el.addEventListener('pointerleave', free);
    const step = (ms: number) => {
      const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000));
      last = ms;
      const moved = scrollY - lastY;
      lastY = scrollY;
      if (moved) way = Math.sign(moved);
      push += (Math.min(900, Math.abs(moved) * 18) - push) * Math.min(1, dt * 6);
      if (!held && half) x = (x - way * (46 + push) * dt) % half;
      el.style.transform = `translate3d(${x > 0 ? x - half : x}px, 0, 0)`;
      frame = requestAnimationFrame(step);
    };
    // The width is measured when it changes, not every frame, and the line only runs while seen.
    const size = new ResizeObserver(() => { half = el.scrollWidth / 2; });
    size.observe(el);
    const sight = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry!.isIntersecting) return;
      last = performance.now();
      lastY = scrollY;
      frame = requestAnimationFrame(step);
    });
    sight.observe(el.parentElement!);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      el.removeEventListener('pointerenter', hold);
      el.removeEventListener('pointerleave', free);
    };
  }, []);

  // Enough copies that a short list still fills a wide screen.
  const fill = Array.from({ length: Math.max(1, Math.ceil(6 / items.length)) }, () => items).flat();
  return (
    <div className="ticker">
      <div className="ticker-run" ref={run}>
        {[0, 1].map((half) => (
          <ul key={half} aria-hidden={half === 1 || undefined}>
            {fill.map((b, i) => (
              <li key={i}>
                <a className="tick" href={`#/b/${b.id}`} tabIndex={half === 0 && i < items.length ? 0 : -1}>
                  <span className="tick-coin"><Mark size={24} /></span>
                  <span className="tick-what"><strong>{b.title}</strong><small>{categoryLabel(b.category)} · {plural(b.applications, 'applicant')}</small></span>
                  <span className="tick-money"><b>{gnot(b.reward)}</b><small>test GNOT</small></span>
                  <span className="tick-cta">Apply</span>
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
