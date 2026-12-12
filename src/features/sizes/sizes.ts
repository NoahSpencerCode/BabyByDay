/**
 * How big the baby is, and a fruit of about the same size, week by week.
 *
 * The table lives in content/sizes/weeks.json, with a source for every number
 * (docs/fruit-sizes.md explains the choices). Weeks count from the first day
 * of the last period (gestational age); each row is day 0 of its week.
 * Between rows, sizes are eased day by day; weeks 6–13 use the Robinson &
 * Fleming crown–rump formula for each day.
 */
import data from '../../../content/sizes/weeks.json';

export type Fruit = {
  name: string;
  /** "a" or "an". */
  article: 'a' | 'an';
  variety?: string;
  /** Real size: long side × short side, and weight. */
  lengthCm: number;
  widthCm: number;
  weightG: number | null;
  /** Why it matches the baby this week. */
  why: string;
  look: string;
  sources: string[];
};

export type Measure = 'crown-rump' | 'crown-heel' | 'greatest';

type WeekRow = {
  week: number;
  fruit: Fruit;
  baby: { lengthCm: number; measure: Measure; weightG: number | null; sources: string[] };
};

const ROWS = (data as WeekRow[]).slice().sort((a, b) => a.week - b.week);
const BY_WEEK = new Map(ROWS.map((row) => [row.week, row]));

export const FIRST_FRUIT_WEEK = ROWS[0].week;
export const LAST_FRUIT_WEEK = ROWS[ROWS.length - 1].week;

/** Crown–rump length in cm on a gestational day (Robinson & Fleming 1975). */
export function crownRumpCm(gestationalDays: number): number {
  const mm = ((gestationalDays - 23.73) / 8.052) ** 2;
  return mm / 10;
}

export type BabySize = {
  week: number;
  fruit: Fruit;
  lengthCm: number;
  measure: Measure;
  weightG: number | null;
};

/** The baby's size on a gestational day, with this week's fruit. Null before the first fruit week. */
export function babySize(gestationalDays: number): BabySize | null {
  const week = Math.floor(gestationalDays / 7);
  if (week < FIRST_FRUIT_WEEK) return null;
  const capped = Math.min(week, LAST_FRUIT_WEEK);
  const row = BY_WEEK.get(capped);
  if (!row) return null;
  const next = BY_WEEK.get(capped + 1);
  const t = week > LAST_FRUIT_WEEK ? 0 : (gestationalDays % 7) / 7;
  // Don't ease across a change in how length is measured (e.g. head-to-heel from week 20).
  const sameMeasure = next && next.baby.measure === row.baby.measure;
  const ease = (a: number, b: number | null | undefined) => (b === null || b === undefined || !sameMeasure ? a : a + (b - a) * t);

  const fromFormula = capped >= 6 && capped < 14 && row.baby.measure === 'crown-rump';
  const lengthCm = fromFormula ? crownRumpCm(gestationalDays) : ease(row.baby.lengthCm, next?.baby.lengthCm);
  const weightG = row.baby.weightG === null ? null : next?.baby.weightG ? row.baby.weightG + (next.baby.weightG - row.baby.weightG) * t : row.baby.weightG;
  return { week: capped, fruit: row.fruit, lengthCm, measure: row.baby.measure, weightG };
}

export function measureLabel(measure: Measure): string {
  return measure === 'crown-heel' ? 'Head to heel' : measure === 'crown-rump' ? 'Head to bottom' : 'Length';
}

export type Units = 'metric' | 'imperial';

/** "5.4 cm", "2.5 mm", "0.1 mm", "2.1 in". */
export function formatLength(cm: number, units: Units): string {
  if (units === 'imperial') {
    const inches = cm / 2.54;
    // Specks are clearer in millimetres, whatever the units.
    if (inches < 0.1) return formatLength(cm, 'metric');
    return `${inches < 10 ? inches.toFixed(1) : Math.round(inches)} in`;
  }
  if (cm < 1) {
    const mm = cm * 10;
    // 0.15 mm (a pollen grain) keeps two decimals; 2.5 mm one.
    return `${Number(mm < 0.5 ? mm.toFixed(2) : mm.toFixed(1))} mm`;
  }
  return `${cm < 10 ? cm.toFixed(1) : Math.round(cm)} cm`;
}

/** "14 g", "1.19 kg", "2.5 oz", "2 lb 10 oz". */
export function formatWeight(g: number, units: Units): string {
  if (units === 'imperial') {
    const oz = g / 28.3495;
    if (oz < 1) return 'under 1 oz';
    if (oz < 16) return `${oz < 10 ? oz.toFixed(1).replace('.0', '') : Math.round(oz)} oz`;
    const lb = Math.floor(oz / 16);
    const rest = Math.round(oz - lb * 16);
    return rest === 16 ? `${lb + 1} lb` : rest ? `${lb} lb ${rest} oz` : `${lb} lb`;
  }
  if (g < 1) return 'under 1 g';
  if (g < 1000) return `${Math.round(g)} g`;
  return `${(g / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
}

/** "a passion fruit", "an avocado". */
export function withArticle(fruit: Fruit): string {
  return `${fruit.article} ${fruit.name}`;
}
