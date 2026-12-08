// The 3D code is split out of the main bundle, fetched by the preloader, and from
// then on used directly: no screen waits for it a second time.
import { lazy, type ComponentType } from 'react';

function preloadable<P extends object>(fetch: () => Promise<{ default: ComponentType<P> }>) {
  let ready: ComponentType<P> | null = null;
  const load = () => fetch().then((m) => { ready = m.default; return m; });
  const Later = lazy(load) as unknown as ComponentType<P>;
  // Which of the two renders is fixed on first mount, so a scene is never rebuilt.
  let first: ComponentType<P> | null = null;
  const Scene = (props: P) => {
    first ??= ready ?? Later;
    const Component = first;
    return <Component {...props} />;
  };
  return Object.assign(Scene, { preload: load });
}

export const HeroScene = preloadable(() => import('./three/HeroScene'));
export const StoryScene = preloadable(() => import('./three/StoryScene'));
export const CoinScene = preloadable(() => import('./three/CoinScene'));
export const CategoryScene = preloadable(() => import('./three/CategoryScene'));
export const ObjectScene = preloadable(() => import('./three/ObjectScene'));

/** Still pictures of the category objects, once drawn. */
export const art: { current: Record<string, string> } = { current: {} };
export const loadArt = () => import('./three/categoryArt').then((m) => (art.current = m.categoryArt()));
