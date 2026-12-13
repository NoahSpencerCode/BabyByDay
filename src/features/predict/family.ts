import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/**
 * What the family tells the predictors: traits of the baby's biological parents and, optionally,
 * grandparents. Some of it is health information (blood type, color vision), so it stays on this
 * device only: it's never sent to our servers, and "Delete everything" clears it.
 */

export const PEOPLE = ['mother', 'father', 'motherMom', 'motherDad', 'fatherMom', 'fatherDad'] as const;
export type PersonId = (typeof PEOPLE)[number];

export const PERSON_LABEL: Record<PersonId, string> = {
  mother: 'Biological mother',
  father: 'Biological father',
  motherMom: 'Her mother',
  motherDad: 'Her father',
  fatherMom: 'His mother',
  fatherDad: 'His father',
};

export type Eye = 'brown' | 'green' | 'blue';
export type BloodGroup = 'A' | 'B' | 'AB' | 'O';

export type Traits = {
  eyes?: Eye;
  redHair?: boolean;
  blood?: BloodGroup;
  rhNegative?: boolean;
  leftHanded?: boolean;
  /** Red–green color blindness. */
  colorBlind?: boolean;
  /** Drinks milk as an adult without trouble. */
  digestsMilk?: boolean;
  /** Finds foods like raw broccoli, kale or tonic water strongly bitter. */
  bitterTaster?: boolean;
  /** Adult height, parents only. */
  heightCm?: number;
};

export type Family = {
  people: Partial<Record<PersonId, Traits>>;
  /** The biological mother's age when the baby was conceived (twin odds and the fun charts). */
  motherAge?: number;
  /** Fraternal twins on the biological mother's side (her parents, siblings or herself). */
  twinsInFamily?: boolean;
  ivf?: 'none' | 'single' | 'multiple';
};

const KEY = 'bbd:family:v1';
let current: Family = { people: {} };
let loaded = false;
const listeners = new Set<(family: Family) => void>();

function publish(next: Family) {
  current = next;
  listeners.forEach((listener) => listener(next));
}

export function updateFamily(change: (family: Family) => Family) {
  const next = change(current);
  publish(next);
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

export function setTrait<K extends keyof Traits>(person: PersonId, key: K, value: Traits[K] | undefined) {
  updateFamily((family) => {
    const traits = { ...family.people[person] };
    if (value === undefined) delete traits[key];
    else traits[key] = value;
    return { ...family, people: { ...family.people, [person]: traits } };
  });
}

/** Forgets everything the family entered (used by "Delete everything"). */
export async function clearFamily() {
  publish({ people: {} });
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function useFamily(): Family {
  const [family, setFamily] = useState<Family>(current);
  useEffect(() => {
    listeners.add(setFamily);
    if (!loaded) {
      loaded = true;
      void AsyncStorage.getItem(KEY)
        .then((saved) => {
          if (!saved) return;
          const parsed = JSON.parse(saved) as Family;
          if (parsed && typeof parsed === 'object' && parsed.people) publish(parsed);
        })
        .catch(() => {});
    }
    return () => {
      listeners.delete(setFamily);
    };
  }, []);
  return family;
}
