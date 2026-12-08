// Pins the shorter column of a two-column page while the longer one scrolls. A
// column taller than the window scrolls until its end is in view, then holds.
export function pin(el: HTMLElement | null) {
  if (!el) return;
  const set = () => { el.style.top = `${Math.min(85, innerHeight - el.offsetHeight - 16)}px`; };
  const sizes = new ResizeObserver(set);
  sizes.observe(el);
  addEventListener('resize', set);
  return () => {
    sizes.disconnect();
    removeEventListener('resize', set);
  };
}
