import { parseJSON, readJSON, writeJSON } from './storage';

export interface PersistedStore<T> {
  subscribe(listener: () => void): () => void;
  getSnapshot(): T | null;
  getServerSnapshot(): null;
  /** Reads localStorage once. Later calls do nothing. */
  hydrate(): void;
  update(fn: (prev: T) => T): void;
  readonly lastWriteFailed: boolean;
}

export interface PersistedStoreOptions<T> {
  readonly key: string;
  parse(raw: unknown): T | null;
  create(): T;
}

/** Module-level safe: nothing touches the browser until subscribe, hydrate or update. */
export function createPersistedStore<T>(opts: PersistedStoreOptions<T>): PersistedStore<T> {
  let value: T | null = null;
  let hydrated = false;
  let writeFailed = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  const onStorage = (e: StorageEvent) => {
    if (e.key !== opts.key) return;
    const next = opts.parse(parseJSON(e.newValue));
    if (next === null) return;
    hydrated = true;
    value = next;
    emit();
  };

  const hydrate = () => {
    if (hydrated) return;
    hydrated = true;
    value = opts.parse(readJSON(opts.key)) ?? opts.create();
    // Write back so a created or cleaned value survives a reload; memory keeps working if this fails.
    writeFailed = !writeJSON(opts.key, value);
    emit();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== 'undefined') window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
      };
    },
    getSnapshot: () => value,
    getServerSnapshot: () => null,
    hydrate,
    update(fn) {
      hydrate();
      if (value === null) return;
      const next = fn(value);
      if (Object.is(next, value)) return;
      value = next;
      writeFailed = !writeJSON(opts.key, next);
      emit();
    },
    get lastWriteFailed() {
      return writeFailed;
    },
  };
}
