import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/**
 * Which of each week's to-dos are ticked. Kept on this device only (it's a reminder list, not
 * something worth sending anywhere); "Delete everything" clears it.
 */

const KEY = 'bbd:todo:v1';
type Store = Record<string, number[]>;
let current: Store = {};
let loaded = false;
const listeners = new Set<(store: Store) => void>();

function publish(next: Store) {
  current = next;
  listeners.forEach((listener) => listener(next));
}

export function toggleTodo(pregnancyId: string, week: number, index: number) {
  const key = `${pregnancyId}:${week}`;
  const done = new Set(current[key] ?? []);
  if (done.has(index)) done.delete(index);
  else done.add(index);
  const next = { ...current, [key]: [...done].sort((a, b) => a - b) };
  publish(next);
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

export async function clearChecklist() {
  publish({});
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function useTodos(pregnancyId: string | undefined, week: number): Set<number> {
  const [store, setStore] = useState<Store>(current);
  useEffect(() => {
    listeners.add(setStore);
    if (!loaded) {
      loaded = true;
      void AsyncStorage.getItem(KEY)
        .then((saved) => {
          if (saved) publish(JSON.parse(saved) as Store);
        })
        .catch(() => {});
    }
    return () => {
      listeners.delete(setStore);
    };
  }, []);
  return new Set(pregnancyId ? (store[`${pregnancyId}:${week}`] ?? []) : []);
}
