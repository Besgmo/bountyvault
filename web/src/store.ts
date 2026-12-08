import { useEffect, useSyncExternalStore } from 'react';

export function createStore<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next: T | ((v: T) => T)) {
      value = typeof next === 'function' ? (next as (v: T) => T)(value) : next;
      subs.forEach((f) => f());
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}

export const useStore = <T,>(s: ReturnType<typeof createStore<T>>) => useSyncExternalStore(s.subscribe, s.get, s.get);

/** Bumped after every confirmed transaction and on a slow timer, so reads on screen run again. */
export const dataVersion = createStore(0);

/** True once the preloader has opened: entrance motion and 3D loops wait for it. */
export const booted = createStore(false);

export interface Loaded<T> { data: T | null; error: string; loading: boolean }

/** Every answer read so far, by key: a screen shows it at once and refreshes behind it. */
interface Answer { data: unknown; error: string; version: number }
const answers = createStore<Record<string, Answer>>({});
const flying = new Map<string, Promise<void>>();

export const peek = <T,>(key: string) => (answers.get()[key]?.data ?? null) as T | null;

// Block time moves on every read, but nothing on screen is finer than a minute.
const comparable = (data: unknown) => JSON.stringify(data, (name, value) => (name === 'now' ? Math.floor(value / 60) : value));

/** Reads into the cache. The same key is asked once per data version. */
export function load<T>(key: string, read: () => Promise<T>, version = dataVersion.get()): Promise<void> {
  const known = answers.get()[key];
  if (known && known.version === version && !known.error) return Promise.resolve();
  const id = `${version}:${key}`;
  let job = flying.get(id);
  if (job) return job;
  const keep = (data: unknown, error: string) => {
    const was = answers.get()[key];
    if (was && was.version > version) return; // a late answer to an older question
    // A refresh that changed nothing leaves the screen alone: nothing is drawn again.
    if (was && !was.error && !error && comparable(was.data) === comparable(data)) {
      was.version = version;
      return;
    }
    answers.set((all) => ({ ...all, [key]: { data: error ? was?.data ?? null : data, error, version } }));
  };
  job = read()
    .then((data) => keep(data, ''), (e: unknown) => keep(null, e instanceof Error ? e.message : String(e)))
    .finally(() => void flying.delete(id));
  flying.set(id, job);
  return job;
}

/** Runs an async read when its key or the data version changes; the last answer stays on screen meanwhile. */
export function useRead<T>(key: string, read: () => Promise<T>): Loaded<T> {
  const version = useStore(dataVersion);
  const get = () => answers.get()[key];
  const answer = useSyncExternalStore(answers.subscribe, get, get);
  useEffect(() => { void load(key, read, version); }, [key, version]);
  return { data: (answer?.data ?? null) as T | null, error: answer?.error ?? '', loading: !answer };
}
