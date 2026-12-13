// Every week and Care guide in content/, each file read only when it is first needed.
import type { Guide, GuideId, WeekContent } from './types';

const WEEKS: Record<number, () => unknown> = {
  1: () => require('../../../content/weeks/week-01.json'),
  2: () => require('../../../content/weeks/week-02.json'),
  3: () => require('../../../content/weeks/week-03.json'),
  4: () => require('../../../content/weeks/week-04.json'),
  5: () => require('../../../content/weeks/week-05.json'),
  6: () => require('../../../content/weeks/week-06.json'),
  7: () => require('../../../content/weeks/week-07.json'),
  8: () => require('../../../content/weeks/week-08.json'),
  9: () => require('../../../content/weeks/week-09.json'),
  10: () => require('../../../content/weeks/week-10.json'),
  11: () => require('../../../content/weeks/week-11.json'),
  12: () => require('../../../content/weeks/week-12.json'),
  13: () => require('../../../content/weeks/week-13.json'),
  14: () => require('../../../content/weeks/week-14.json'),
  15: () => require('../../../content/weeks/week-15.json'),
  16: () => require('../../../content/weeks/week-16.json'),
  17: () => require('../../../content/weeks/week-17.json'),
  18: () => require('../../../content/weeks/week-18.json'),
  19: () => require('../../../content/weeks/week-19.json'),
  20: () => require('../../../content/weeks/week-20.json'),
  21: () => require('../../../content/weeks/week-21.json'),
  22: () => require('../../../content/weeks/week-22.json'),
  23: () => require('../../../content/weeks/week-23.json'),
  24: () => require('../../../content/weeks/week-24.json'),
  25: () => require('../../../content/weeks/week-25.json'),
  26: () => require('../../../content/weeks/week-26.json'),
  27: () => require('../../../content/weeks/week-27.json'),
  28: () => require('../../../content/weeks/week-28.json'),
  29: () => require('../../../content/weeks/week-29.json'),
  30: () => require('../../../content/weeks/week-30.json'),
  31: () => require('../../../content/weeks/week-31.json'),
  32: () => require('../../../content/weeks/week-32.json'),
  33: () => require('../../../content/weeks/week-33.json'),
  34: () => require('../../../content/weeks/week-34.json'),
  35: () => require('../../../content/weeks/week-35.json'),
  36: () => require('../../../content/weeks/week-36.json'),
  37: () => require('../../../content/weeks/week-37.json'),
  38: () => require('../../../content/weeks/week-38.json'),
  39: () => require('../../../content/weeks/week-39.json'),
  40: () => require('../../../content/weeks/week-40.json'),
  41: () => require('../../../content/weeks/week-41.json'),
  42: () => require('../../../content/weeks/week-42.json'),
};

const GUIDES: Record<GuideId, () => unknown> = {
  'warning-signs': () => require('../../../content/care/warning-signs.json'),
  'appointments': () => require('../../../content/care/appointments.json'),
  'foods': () => require('../../../content/care/foods.json'),
  'weight-gain': () => require('../../../content/care/weight-gain.json'),
  'symptoms': () => require('../../../content/care/symptoms.json'),
  'trimesters': () => require('../../../content/care/trimesters.json'),
  'exercise': () => require('../../../content/care/exercise.json'),
  'loss-support': () => require('../../../content/care/loss-support.json'),
};

/** The health content for a week of pregnancy (1–42). */
export function weekContent(week: number): WeekContent | null {
  const load = WEEKS[Math.min(42, Math.max(1, Math.round(week)))];
  return load ? (load() as WeekContent) : null;
}

export function guide(id: string): Guide | null {
  const load = GUIDES[id as GuideId];
  return load ? (load() as Guide) : null;
}
