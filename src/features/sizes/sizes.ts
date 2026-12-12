/**
 * How big the baby is, and a fruit of about the same size, week by week.
 *
 * PROVISIONAL (Phase 1). The final fruit choices, art and size table come with
 * Phase 2's art review; weeks 23–40 are due to get one distinct fruit each.
 *
 * Sources, all counted from the first day of the last period (gestational age):
 * - Length, weeks 6–13: Robinson & Fleming (1975) crown–rump length,
 *   CRL mm = ((GA days − 23.73) / 8.052)², worked out for each day.
 * - Length, weeks 14–19 (crown–rump) and 20–40 (crown–heel): UNSW Embryology
 *   fetal development table (Cussen 1990, Hansen 2003, Archie 2006). The table
 *   jumps 4.6 cm between weeks 24 and 25; weeks 25–27 are evened out.
 * - Weight, weeks 8–19: the same UNSW table. From week 20: WHO fetal growth
 *   charts, 50th-percentile estimated fetal weight (Kiserud et al. 2017).
 * - Fruit sizes: Morton, Fruits of Warm Climates (1987), and others in the
 *   research notes.
 */

export type FruitShape = 'seed' | 'round' | 'oval' | 'banana' | 'bananas' | 'spiky' | 'hairy' | 'striped' | 'crowned' | 'ribbed';

export type Fruit = {
  name: string;
  /** "a" or "an". */
  article: 'a' | 'an';
  /** Drawn size in cm: long side × short side. */
  lengthCm: number;
  widthCm: number;
  color: string;
  shape: FruitShape;
};

type WeekRow = {
  week: number;
  fruit: Fruit;
  /** Baby's length at the start of the week, in cm. */
  lengthCm: number;
  /** Baby's weight at the start of the week, in grams (none before week 8). */
  weightG: number | null;
};

const f = (name: string, lengthCm: number, widthCm: number, color: string, shape: FruitShape, article: 'a' | 'an' = 'a'): Fruit => ({
  name,
  article,
  lengthCm,
  widthCm,
  color,
  shape,
});

const WEEKS: WeekRow[] = [
  { week: 4, fruit: f('poppy seed', 0.1, 0.08, '#4B5563', 'seed'), lengthCm: 0.1, weightG: null },
  { week: 5, fruit: f('sesame seed', 0.35, 0.2, '#F2E6C9', 'seed'), lengthCm: 0.25, weightG: null },
  { week: 6, fruit: f('papaya seed', 0.5, 0.45, '#2B2522', 'seed'), lengthCm: 0.5, weightG: null },
  { week: 7, fruit: f('coffee cherry', 1.4, 1.2, '#C0392B', 'oval'), lengthCm: 1.0, weightG: null },
  { week: 8, fruit: f('acerola cherry', 2.0, 1.8, '#D7263D', 'round', 'an'), lengthCm: 1.6, weightG: 1 },
  { week: 9, fruit: f('calamansi', 3.0, 3.0, '#9DBF3C', 'round'), lengthCm: 2.3, weightG: 2 },
  { week: 10, fruit: f('lychee', 4.0, 3.4, '#D94B5B', 'oval'), lengthCm: 3.1, weightG: 4 },
  { week: 11, fruit: f('rambutan', 4.5, 3.8, '#D7263D', 'hairy'), lengthCm: 4.1, weightG: 7 },
  { week: 12, fruit: f('passion fruit', 5.5, 5.2, '#6B2D5C', 'round'), lengthCm: 5.4, weightG: 14 },
  { week: 13, fruit: f('mangosteen', 7.5, 7.0, '#5B1F3A', 'round'), lengthCm: 7.4, weightG: 23 },
  { week: 14, fruit: f('guava', 8.0, 6.5, '#B5D56A', 'oval'), lengthCm: 8.7, weightG: 43 },
  { week: 15, fruit: f('starfruit', 10, 6, '#F2D13E', 'ribbed'), lengthCm: 10.1, weightG: 70 },
  { week: 16, fruit: f('dragon fruit', 12, 9, '#E5508A', 'spiky'), lengthCm: 11.6, weightG: 100 },
  { week: 17, fruit: f('avocado', 13, 8, '#4E7A3A', 'oval', 'an'), lengthCm: 13.0, weightG: 140 },
  { week: 18, fruit: f('cherimoya', 14, 11, '#9CC17A', 'round'), lengthCm: 14.2, weightG: 190 },
  { week: 19, fruit: f('mango', 15, 10, '#F6B73C', 'oval'), lengthCm: 15.3, weightG: 240 },
  { week: 20, fruit: f('banana', 20, 4, '#F8D84A', 'banana'), lengthCm: 25.6, weightG: 330 },
  { week: 21, fruit: f('cacao pod', 22, 9, '#D9822B', 'ribbed'), lengthCm: 26.7, weightG: 398 },
  { week: 22, fruit: f('papaya', 15, 10, '#F28C38', 'oval'), lengthCm: 27.8, weightG: 476 },
  { week: 23, fruit: f('husked coconut', 10, 9, '#8B5A2B', 'hairy'), lengthCm: 28.9, weightG: 565 },
  { week: 24, fruit: f('breadfruit', 15, 13, '#9CBF3B', 'round'), lengthCm: 30.0, weightG: 665 },
  { week: 25, fruit: f('pomelo', 17, 16, '#D8E37A', 'round'), lengthCm: 31.9, weightG: 778 },
  { week: 26, fruit: f('hand of bananas', 20, 15, '#F8D84A', 'bananas'), lengthCm: 33.8, weightG: 902 },
  { week: 27, fruit: f('pineapple', 18, 11, '#E8B53A', 'crowned'), lengthCm: 35.7, weightG: 1039 },
  { week: 28, fruit: f('durian', 20, 15, '#A9B34A', 'spiky'), lengthCm: 37.6, weightG: 1189 },
  { week: 29, fruit: f('green coconut', 24, 20, '#6FA84B', 'round'), lengthCm: 38.6, weightG: 1350 },
  { week: 30, fruit: f('pineapple', 22, 13, '#E0A03A', 'crowned'), lengthCm: 39.9, weightG: 1523 },
  { week: 31, fruit: f('big pomelo', 22, 21, '#D8E37A', 'round'), lengthCm: 41.1, weightG: 1707 },
  { week: 32, fruit: f('large papaya', 30, 15, '#F28C38', 'oval'), lengthCm: 42.4, weightG: 1901 },
  { week: 33, fruit: f('soursop', 25, 14, '#6E9E47', 'spiky'), lengthCm: 43.7, weightG: 2103 },
  { week: 34, fruit: f('large durian', 26, 20, '#A9B34A', 'spiky'), lengthCm: 45.0, weightG: 2312 },
  { week: 35, fruit: f('big pineapple', 25, 15, '#E8B53A', 'crowned'), lengthCm: 46.2, weightG: 2527 },
  { week: 36, fruit: f('big breadfruit', 25, 22, '#9CBF3B', 'round'), lengthCm: 47.4, weightG: 2745 },
  { week: 37, fruit: f('small watermelon', 22, 20, '#3E8E41', 'striped'), lengthCm: 48.6, weightG: 2966 },
  { week: 38, fruit: f('giant coconut', 30, 25, '#6FA84B', 'round'), lengthCm: 49.8, weightG: 3186 },
  { week: 39, fruit: f('watermelon', 22, 22, '#2F6B3A', 'striped'), lengthCm: 50.7, weightG: 3403 },
  { week: 40, fruit: f('small jackfruit', 35, 25, '#B8B33A', 'spiky'), lengthCm: 51.2, weightG: 3617 },
];

export const FIRST_FRUIT_WEEK = 4;
export const LAST_FRUIT_WEEK = 40;

/** Crown–rump length in cm on a given gestational day (Robinson & Fleming 1975). */
export function crownRumpCm(gestationalDays: number): number {
  const mm = ((gestationalDays - 23.73) / 8.052) ** 2;
  return mm / 10;
}

export type BabySize = {
  week: number;
  fruit: Fruit;
  lengthCm: number;
  /** Head to bottom (curled up) before week 20; head to heel from week 20. */
  measure: 'crown-rump' | 'crown-heel';
  weightG: number | null;
};

/**
 * The baby's size on a gestational day: the week's fruit, with length and
 * weight eased between this week's and next week's values. Null before week 4.
 */
export function babySize(gestationalDays: number): BabySize | null {
  const week = Math.floor(gestationalDays / 7);
  if (week < FIRST_FRUIT_WEEK) return null;
  const capped = Math.min(week, LAST_FRUIT_WEEK);
  const row = WEEKS[capped - FIRST_FRUIT_WEEK];
  const next = WEEKS[capped - FIRST_FRUIT_WEEK + 1];
  const t = week > LAST_FRUIT_WEEK ? 0 : (gestationalDays % 7) / 7;

  // Week 20 is where the measure switches to head-to-heel, so don't ease across it.
  const ease = (a: number, b: number | undefined) => (b === undefined || (capped === 19 && b > a * 1.4) ? a : a + (b - a) * t);
  const fromFormula = week >= 6 && week < 14;
  const lengthCm = fromFormula ? crownRumpCm(gestationalDays) : ease(row.lengthCm, next?.lengthCm);
  const weightG = row.weightG === null ? null : ease(row.weightG, next?.weightG ?? undefined);

  return { week: capped, fruit: row.fruit, lengthCm, measure: capped >= 20 ? 'crown-heel' : 'crown-rump', weightG };
}

export type Units = 'metric' | 'imperial';

/** "5.4 cm", "8 mm", "2.1 in". */
export function formatLength(cm: number, units: Units): string {
  if (units === 'imperial') {
    const inches = cm / 2.54;
    if (inches < 0.1) return 'less than ⅒ in';
    return `${inches < 10 ? inches.toFixed(1) : Math.round(inches)} in`;
  }
  if (cm < 1) return `${Math.max(0.1, Math.round(cm * 100) / 10)} mm`;
  return `${cm < 10 ? cm.toFixed(1) : Math.round(cm)} cm`;
}

/** "14 g", "1.2 kg", "3 oz", "2 lb 5 oz". */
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
