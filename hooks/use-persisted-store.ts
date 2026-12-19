'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { PersistedStore } from '@/lib/persisted-store';

/** Returns null on the server and on the first client render, then the stored value. */
export function usePersistedStore<T>(store: PersistedStore<T>): T | null {
  const value = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  useEffect(() => {
    store.hydrate();
  }, [store]);
  return value;
}
