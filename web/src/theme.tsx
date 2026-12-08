// Light or night. The new theme opens as a circle from the button that asked for it.
import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { stillness } from './motion';
import { createStore, useStore } from './store';
import { Icon } from './ui';

const initial = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = initial;
const themeStore = createStore(initial);

function flip(e: MouseEvent<HTMLButtonElement>) {
  const next = themeStore.get() === 'dark' ? 'light' : 'dark';
  localStorage.setItem('bv.theme', next);
  const apply = () => {
    document.documentElement.dataset.theme = next;
    flushSync(() => themeStore.set(next));
  };
  if (!document.startViewTransition || stillness()) return apply();
  const box = e.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  void document.startViewTransition(apply).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
}

export function ThemeButton({ className = 'icon-button' }: { className?: string }) {
  const theme = useStore(themeStore);
  return (
    <button type="button" className={className} onClick={flip} aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
      <span className="theme-icon" key={theme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
    </button>
  );
}
