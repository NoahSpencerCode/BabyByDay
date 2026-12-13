import { addDays, daysBetween, parseISODate, type ISODate } from '@/lib/dates';

/**
 * When might the baby come? A model of when labor starts on its own, by day of pregnancy
 * (gestational day 280 is the due date):
 * - most births: a bell curve centered a day after the due date, spread so that about 1 in 20
 *   babies arrive on the due date itself and about two thirds within a week of it (Khambalia 2013,
 *   18,708 spontaneous labors; Jukic 2013);
 * - a smaller, wider early bump for babies who come before 37 weeks.
 * Planned inductions and cesareans change everything, so the app says so beside the odds.
 */

export const BIRTH_MODEL = {
  main: { weight: 0.94, mean: 281, sd: 7.5 },
  early: { weight: 0.06, mean: 252, sd: 14 },
  /** Gestational days the model covers: 22 weeks to 43 weeks. */
  first: 154,
  last: 301,
} as const;

function normalPdf(x: number, mean: number, sd: number) {
  return Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));
}

/** Chance of birth on each gestational day, before knowing anything about today. */
export function birthCurve(): number[] {
  const { main, early, first, last } = BIRTH_MODEL;
  const raw: number[] = [];
  for (let day = first; day <= last; day++) {
    raw.push(main.weight * normalPdf(day, main.mean, main.sd) + early.weight * normalPdf(day, early.mean, early.sd));
  }
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((p) => p / sum);
}

const CURVE = birthCurve();

export type BirthDay = { date: ISODate; gestationalDay: number; chance: number };

export type BirthOdds = {
  /** Every remaining day in the model, with its chance (given the baby hasn't arrived yet). */
  days: BirthDay[];
  onDueDate: number;
  beforeDueDate: number;
  afterDueDate: number;
  withinAWeek: number;
  /** Today and the next two days. */
  next72Hours: number;
  /** The single most likely day. */
  likeliest: BirthDay;
  /** The middle half of the chances: half of babies like this one arrive between these dates. */
  middleHalf: { from: ISODate; to: ISODate };
  /** Past the end of the model (43 weeks): a birth would be planned by then. */
  pastModel: boolean;
};

/** Birth odds for each remaining day, given the due date and that the baby isn't here yet today. */
export function birthOdds(dueDate: ISODate, today: ISODate): BirthOdds {
  const todayGestational = 280 - daysBetween(today, dueDate);
  const startDay = Math.max(BIRTH_MODEL.first, todayGestational);
  const pastModel = todayGestational > BIRTH_MODEL.last;
  const days: BirthDay[] = [];
  let remaining = 0;
  CURVE.forEach((p, i) => {
    const day = BIRTH_MODEL.first + i;
    if (day >= startDay) remaining += p;
  });
  CURVE.forEach((p, i) => {
    const day = BIRTH_MODEL.first + i;
    if (day < startDay) return;
    days.push({ date: addDays(dueDate, day - 280), gestationalDay: day, chance: remaining > 0 ? p / remaining : 0 });
  });
  const sum = (test: (d: BirthDay) => boolean) => days.filter(test).reduce((s, d) => s + d.chance, 0);
  const likeliest = days.reduce((best, d) => (d.chance > best.chance ? d : best), days[0] ?? { date: dueDate, gestationalDay: 280, chance: 0 });

  let running = 0;
  let from = days[0]?.date ?? dueDate;
  let to = days[days.length - 1]?.date ?? dueDate;
  let foundFrom = false;
  for (const d of days) {
    running += d.chance;
    if (!foundFrom && running >= 0.25) {
      from = d.date;
      foundFrom = true;
    }
    if (running >= 0.75) {
      to = d.date;
      break;
    }
  }

  return {
    days,
    onDueDate: sum((d) => d.gestationalDay === 280),
    beforeDueDate: sum((d) => d.gestationalDay < 280),
    afterDueDate: sum((d) => d.gestationalDay > 280),
    withinAWeek: sum((d) => Math.abs(d.gestationalDay - 280) <= 7),
    next72Hours: sum((d) => d.gestationalDay >= todayGestational && d.gestationalDay < todayGestational + 3),
    likeliest,
    middleHalf: { from, to },
    pastModel,
  };
}

/** Western star signs, by the date each one starts (month, day). */
export const STAR_SIGNS = [
  { name: 'Capricorn', from: [12, 22] },
  { name: 'Aquarius', from: [1, 20] },
  { name: 'Pisces', from: [2, 19] },
  { name: 'Aries', from: [3, 21] },
  { name: 'Taurus', from: [4, 20] },
  { name: 'Gemini', from: [5, 21] },
  { name: 'Cancer', from: [6, 21] },
  { name: 'Leo', from: [7, 23] },
  { name: 'Virgo', from: [8, 23] },
  { name: 'Libra', from: [9, 23] },
  { name: 'Scorpio', from: [10, 23] },
  { name: 'Sagittarius', from: [11, 22] },
] as const;

export function starSign(date: ISODate): string {
  const d = parseISODate(date);
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1222 || md < 120) return 'Capricorn';
  let sign = 'Aquarius';
  for (const s of STAR_SIGNS.slice(1)) if (md >= s.from[0] * 100 + s.from[1]) sign = s.name;
  return sign;
}

/** Modern birthstones by month (the list jewelers in the US and UK use). */
export const BIRTHSTONES = [
  'Garnet',
  'Amethyst',
  'Aquamarine',
  'Diamond',
  'Emerald',
  'Pearl',
  'Ruby',
  'Peridot',
  'Sapphire',
  'Opal',
  'Topaz',
  'Turquoise',
] as const;

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** Adds up the day-by-day chances into groups (star sign, birthstone month, weekday), largest first. */
export function groupOdds(days: BirthDay[], key: (date: ISODate) => string): { name: string; chance: number }[] {
  const totals = new Map<string, number>();
  for (const d of days) totals.set(key(d.date), (totals.get(key(d.date)) ?? 0) + d.chance);
  return [...totals.entries()].map(([name, chance]) => ({ name, chance })).sort((a, b) => b.chance - a.chance);
}

export const birthstoneOf = (date: ISODate) => {
  const d = parseISODate(date);
  return `${BIRTHSTONES[d.getMonth()]} (${d.toLocaleDateString('en-US', { month: 'long' })})`;
};
export const weekdayOf = (date: ISODate) => WEEKDAYS[parseISODate(date).getDay()];

/**
 * The "night-owl clock": babies whose labor starts on its own are born a little more often in the
 * small hours, peaking around 4 a.m. (births in England, Martin 2018). A gentle wave around the clock.
 */
export const NIGHT_PEAK_HOUR = 4;
export const NIGHT_STRENGTH = 0.18;

export function hourOdds(): number[] {
  const raw = Array.from({ length: 24 }, (_, h) => 1 + NIGHT_STRENGTH * Math.cos((2 * Math.PI * (h - NIGHT_PEAK_HOUR)) / 24));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((p) => p / sum);
}
