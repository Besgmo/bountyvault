// The motion layer: counting figures, reveal on scroll and the
// media query hook. Everything stands still when the system asks for less motion.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

export const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useMedia(query: string) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const change = () => setOn(list.matches);
    list.addEventListener('change', change);
    return () => list.removeEventListener('change', change);
  }, [query]);
  return on;
}

/** Whether the dark theme is on, following the attribute on <html>. */
export function useDark() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.theme === 'dark');
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    read();
    return () => watch.disconnect();
  }, []);
  return dark;
}

/** A figure that counts up to its value. Text that is not a number is shown as is. */
export function Count({ value }: { value: string }) {
  const target = Number(value.replace(/,/g, ''));
  const digits = value.split('.')[1]?.length ?? 0;
  const [now, setNow] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(target) || stillness()) return;
    const start = performance.now();
    const base = from.current;
    let frame = requestAnimationFrame(function step(ms) {
      const t = Math.min(1, (ms - start) / 900);
      from.current = base + (target - base) * (1 - (1 - t) ** 4);
      setNow(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  if (!Number.isFinite(target) || stillness()) return <>{value}</>;
  return (
    <span className="count-up">
      <span aria-hidden="true">{now.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

/** Text that rises into view from under a mask, one word (or letter) after another. */
export function Words({ text, by = ' ' }: { text: string; by?: ' ' | '' }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(by).map((part, i) => (
          <Fragment key={i}>
            {i > 0 && by}
            <span className="mw"><span style={{ '--w': i } as CSSProperties}>{part}</span></span>
          </Fragment>
        ))}
      </span>
    </>
  );
}

/**
 * Starts the mask reveal of everything marked [data-reveal] (its children), [data-mask]
 * (its words) and every card, as it scrolls into view.
 * The mark of "seen" is a data attribute, so React re-rendering a class does not undo it.
 */
export function useMotion(ready: boolean) {
  useLayoutEffect(() => {
    if (!ready || stillness()) return;
    const root = document.documentElement;
    root.classList.add('motion');
    // What a screen switch brings into view is there at once; only its headline still rises.
    // What is reached by scrolling, or on first opening, is revealed.
    let switched = -1000;
    const moved = () => { switched = performance.now(); };
    addEventListener('hashchange', moved);
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute('data-in', document.hidden || performance.now() - switched < 250 ? 'now' : '');
        seen.unobserve(e.target);
      }
    });
    const scan = () => document.querySelectorAll(':is([data-reveal], [data-mask], main .card):not([data-in])').forEach((el) => seen.observe(el));
    const grown = new MutationObserver(scan);
    grown.observe(document.body, { childList: true, subtree: true });
    scan();

    return () => {
      root.classList.remove('motion');
      seen.disconnect();
      grown.disconnect();
      removeEventListener('hashchange', moved);
    };
  }, [ready]);
}
