import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/** What the size pictures show: the week's fruit, or a drawing of the baby. */
export type ArtMode = 'fruit' | 'baby';

const KEY = 'bbd:art-mode';
let current: ArtMode = 'fruit';
let loaded = false;
const listeners = new Set<(mode: ArtMode) => void>();

/** Kept on this device only: it's a display preference, not personal data. */
export function setArtMode(mode: ArtMode) {
  current = mode;
  listeners.forEach((listener) => listener(mode));
  void AsyncStorage.setItem(KEY, mode).catch(() => {});
}

export function useArtMode(): ArtMode {
  const [mode, setMode] = useState<ArtMode>(current);
  useEffect(() => {
    listeners.add(setMode);
    if (!loaded) {
      loaded = true;
      void AsyncStorage.getItem(KEY)
        .then((saved) => {
          if ((saved === 'fruit' || saved === 'baby') && saved !== current) setArtMode(saved);
        })
        .catch(() => {});
    }
    return () => {
      listeners.delete(setMode);
    };
  }, []);
  return mode;
}
