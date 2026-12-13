import { parseISODate, type ISODate } from '@/lib/dates';

/**
 * Twins, size at birth, and the folk "predictors". The folk ones are shown as just for fun: they
 * do no better than a coin flip (the Chinese chart was tested on 2.8 million Swedish births,
 * Villamor 2010).
 */

/** US twin births per 1,000 births by the mother's age (2024; NCHS Health E-Stats 117). */
export const TWIN_RATE_BY_AGE = [
  { under: 20, rate: 16.1 },
  { under: 25, rate: 22.7 },
  { under: 30, rate: 28.9 },
  { under: 35, rate: 33.2 },
  { under: 40, rate: 35.4 },
  { under: Infinity, rate: 35.6 },
] as const;

/** Identical twins happen at a steady rate of about 4 per 1,000 everywhere (Hoekstra 2008). */
export const IDENTICAL_PER_1000 = 4;

/**
 * The chance of twins, before the first scan shows how many babies there are. Fraternal twins run
 * in the mother's family (about twice as likely when there are fraternal twins on her side;
 * Hoekstra 2008); identical twins don't. Fertility treatment is left to the clinic, which knows
 * how many embryos were transferred.
 */
export function twinChance(motherAge: number | null, twinsInFamily: boolean | undefined): { chance: number; byAge: boolean } {
  const row = motherAge === null ? null : TWIN_RATE_BY_AGE.find((r) => motherAge < r.under) ?? null;
  const perThousand = row ? row.rate : 30.1;
  const fraternal = Math.max(0, perThousand - IDENTICAL_PER_1000) * (twinsInFamily ? 2 : 1);
  return { chance: (fraternal + IDENTICAL_PER_1000) / 1000, byAge: row !== null };
}

/** WHO Child Growth Standards at birth: median and the range covering about 95% (±2 SD). */
export const BIRTH_SIZE = {
  boy: { weightKg: [2.459, 3.346, 4.419], lengthCm: [46.1, 49.9, 53.7] },
  girl: { weightKg: [2.395, 3.232, 4.23], lengthCm: [45.4, 49.1, 52.9] },
} as const;

/**
 * The "Mayan" method: if the mother's age at conception and the month of conception are both odd
 * or both even, it says girl; otherwise boy.
 */
export function mayan(age: number, conception: ISODate): 'girl' | 'boy' {
  const month = parseISODate(conception).getMonth() + 1;
  return (age + month) % 2 === 0 ? 'girl' : 'boy';
}

/**
 * The Chinese gender chart (the version most sites publish): rows are the mother's lunar age at
 * conception (18–45), columns the lunar month of conception (1–12). Charts vary between sources.
 */
const CHART: Record<number, string> = {
  18: 'GBGBBBBBBBBB',
  19: 'BGBGGBBBBBGG',
  20: 'GBGBBBBBBGBB',
  21: 'BGGGGGGGGGGG',
  22: 'GBBGBGGBGGGG',
  23: 'BBGBBGBGBBBG',
  24: 'BGBBGBBGGGGG',
  25: 'GBBGGBGBBBBB',
  26: 'BGBGGBGBGGGG',
  27: 'GBGBGGBBBBGB',
  28: 'BGBGGGBBBBGG',
  29: 'GBGGBBBBBGGG',
  30: 'BGGGGGGGGGBB',
  31: 'BGBGGGGGGGGB',
  32: 'BGBGGGGGGGGB',
  33: 'GBGBGGGBGGGB',
  34: 'BGBGGGGGGGBB',
  35: 'BBGBGGGBGGBB',
  36: 'GBBGBGGGBBBB',
  37: 'BGBBGBGBGBGB',
  38: 'GBGBBGBGBGBG',
  39: 'BGBBBGGBGBGG',
  40: 'GBGBGBBGBGBG',
  41: 'BGBGBGBBGBGB',
  42: 'GBGBGBGBBGBG',
  43: 'BGBGBGBGBBBB',
  44: 'BBGBBBGBGBGG',
  45: 'GBBGGGBGBGBB',
};

/** The Chinese lunar month (1–12) and lunar year of a date, using the device's Chinese calendar. */
export function lunarDate(date: ISODate): { month: number; year: number; exact: boolean } {
  const d = parseISODate(date);
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
    const month = parseInt(parts.find((p) => p.type === 'month')?.value ?? '', 10);
    const related = parts.find((p) => (p.type as string) === 'relatedYear')?.value;
    const year = parseInt(related ?? '', 10);
    if (month >= 1 && month <= 12 && year > 1900) return { month, year, exact: true };
  } catch {
    // Fall through to the rough version below.
  }
  // Without a Chinese calendar on the device, the lunar month runs roughly a month behind.
  const month = d.getMonth() === 0 ? 12 : d.getMonth();
  return { month, year: d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(), exact: false };
}

/**
 * The chart's answer. It uses the mother's lunar age at conception, which the chart's publishers
 * simplify to her age plus one, and the lunar month of conception.
 */
export function chineseChart(motherAge: number | undefined, conception: ISODate): { answer: 'girl' | 'boy'; lunarAge: number; lunarMonth: number } | null {
  if (motherAge === undefined) return null;
  const lunarAge = Math.round(motherAge) + 1;
  const row = CHART[lunarAge];
  if (!row) return null;
  const { month } = lunarDate(conception);
  return { answer: row[month - 1] === 'B' ? 'boy' : 'girl', lunarAge, lunarMonth: month };
}

/** Old wives' tales about the baby's sex, and what studies found. */
export const SEX_MYTHS = [
  {
    myth: 'A heart rate over 140 means a girl',
    found: 'In 477 first-trimester scans, boys’ and girls’ heart rates were about the same (McKenna 2006).',
    source: 'mckenna-2006',
  },
  {
    myth: 'Carrying high means a girl, carrying low means a boy',
    found: 'The shape of the bump had nothing to do with the baby’s sex in a study of 104 pregnancies (Perry 1999).',
    source: 'perry-1999',
  },
  {
    myth: 'Craving sweets means a girl, salty means a boy',
    found: 'No study shows cravings predict the sex; the closest one found no clear link (Kloub 2024).',
    source: 'kloub-2024',
  },
  {
    myth: 'Heartburn means a baby with lots of hair',
    found: 'Surprisingly, one small study found more heartburn went with more newborn hair, though not with the sex (Costigan 2006).',
    source: 'costigan-2006',
  },
] as const;
