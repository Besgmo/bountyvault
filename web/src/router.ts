// A small hash router: the app is static files and works from any folder.
import { useSyncExternalStore } from 'react';

const read = () => window.location.hash.replace(/^#/, '') || '/';
const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, read, () => '/');
  return path.split('?')[0].split('/').filter(Boolean);
}

export const go = (to: string) => {
  window.location.hash = to;
  window.scrollTo({ top: 0 });
};
