import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/** Skin tones for the hands in the fruit pictures (see art/hands.mjs). */
export const HAND_TONES = ['light', 'medium', 'tan', 'deep'] as const;
export type HandTone = (typeof HAND_TONES)[number];

export const HAND_TONE_SWATCH: Record<HandTone, string> = {
  light: '#F4D3BB',
  medium: '#E5B08C',
  tan: '#C68962',
  deep: '#8E5B3F',
};

const KEY = 'bbd:hand-tone';
let current: HandTone = 'medium';
let loaded = false;
const listeners = new Set<(tone: HandTone) => void>();

function isTone(value: unknown): value is HandTone {
  return typeof value === 'string' && (HAND_TONES as readonly string[]).includes(value);
}

/** Kept on this device only: it's a display preference, not personal data. */
export function setHandTone(tone: HandTone) {
  current = tone;
  listeners.forEach((listener) => listener(tone));
  void AsyncStorage.setItem(KEY, tone).catch(() => {});
}

export function useHandTone(): HandTone {
  const [tone, setTone] = useState<HandTone>(current);
  useEffect(() => {
    listeners.add(setTone);
    if (!loaded) {
      loaded = true;
      void AsyncStorage.getItem(KEY)
        .then((saved) => {
          if (isTone(saved) && saved !== current) setHandTone(saved);
        })
        .catch(() => {});
    }
    return () => {
      listeners.delete(setTone);
    };
  }, []);
  return tone;
}
