/**
 * Pregnancy dating: a due date from what someone knows, and where the
 * pregnancy is on any given day.
 *
 * Gestational age counts from the first day of the last menstrual period
 * (LMP), or the day it would have been for the other methods: that is day 0,
 * and the due date is day 280 (40w0d). Every date is a local calendar date
 * (ISODate, "YYYY-MM-DD"), so a day is a calendar day wherever the person
 * is, however long daylight-saving time makes it.
 *
 * Sources (last reviewed 2026-12-11):
 * - ACOG Committee Opinion 700, "Methods for Estimating the Due Date" (with
 *   AIUM and SMFM), Obstet Gynecol 2017;129(5):e150–e154, PMID 28426621.
 * - ACOG Committee Opinion 579, "Definition of Term Pregnancy" (2013),
 *   PMID 24150030.
 * - Johns Hopkins Medicine, "Calculating a Due Date": Naegele's rule assumes
 *   a 28-day cycle.
 * - NHS, "Pregnancy week by week": trimesters of weeks 1–12, 13–27 and 28+.
 */

import { addDays, daysBetween, parseISODate, toISODate, type ISODate } from '@/lib/dates';

/**
 * How someone knows their dates:
 * - `due_date`: the due date itself (from a provider or a dating scan)
 * - `lmp`: the first day of the last menstrual period
 * - `conception`: the day of conception
 * - `ivf_day3` / `ivf_day5`: the day a 3- or 5-day-old embryo was transferred
 */
export type DatingMethod = 'due_date' | 'lmp' | 'conception' | 'ivf_day3' | 'ivf_day5';

export const DATING_METHODS: readonly DatingMethod[] = ['due_date', 'lmp', 'conception', 'ivf_day3', 'ivf_day5'];

/** Narrows a stored value, such as pregnancies.dating_method, to a DatingMethod. */
export function isDatingMethod(value: unknown): value is DatingMethod {
  return typeof value === 'string' && (DATING_METHODS as readonly string[]).includes(value);
}

/** Cycle lengths the LMP method accepts, in days. pregnancies.cycle_length has the same check. */
export const MIN_CYCLE_LENGTH = 21;
export const MAX_CYCLE_LENGTH = 45;
export const DEFAULT_CYCLE_LENGTH = 28;

const weeks = (n: number) => n * 7;

/** Gestational age on the due date: 40w0d. */
const DUE_DATE_DAYS = weeks(40);
/** Gestational age on the day of conception: 2w0d. */
const CONCEPTION_DAYS = weeks(2);

/**
 * Days from the date entered to the due date.
 * - LMP: Naegele's rule, 280 days (ACOG CO 700), adjusted for cycle length in dueDateFrom.
 * - Conception: 266 days, because conception comes about 14 days after the LMP.
 * - IVF: ACOG CO 700 dates from "the age of the embryo and the date of
 *   transfer": 261 days after a day-5 transfer and 263 days after a day-3
 *   transfer (266 days from fertilization, minus the embryo's age).
 */
const DAYS_TO_DUE_DATE: Record<DatingMethod, number> = {
  due_date: 0,
  lmp: 280,
  conception: 266,
  ivf_day3: 263,
  ivf_day5: 261,
};

/**
 * The due date for a dating method and the date entered for it. `cycleLength`
 * only matters for `lmp` (21–45 days, default 28). Throws a RangeError for
 * malformed input: an unknown method, a date that isn't a real YYYY-MM-DD
 * date, or a cycle length out of range. Check with validateDatingInput first.
 */
export function dueDateFrom(method: DatingMethod, date: ISODate, cycleLength: number = DEFAULT_CYCLE_LENGTH): ISODate {
  if (!isDatingMethod(method)) throw new RangeError(`Unknown dating method: ${String(method)}`);
  assertISODate(date);
  if (method !== 'lmp') return addDays(date, DAYS_TO_DUE_DATE[method]);
  if (!isCycleLength(cycleLength)) {
    throw new RangeError(`Cycle length must be a whole number from ${MIN_CYCLE_LENGTH} to ${MAX_CYCLE_LENGTH}`);
  }
  // Naegele's rule assumes a 28-day cycle, with ovulation on day 14. Ovulation
  // comes about 14 days before the next period whatever the cycle length, so a
  // longer or shorter cycle moves it, and the due date, by the difference.
  return addDays(date, DAYS_TO_DUE_DATE.lmp + cycleLength - DEFAULT_CYCLE_LENGTH);
}

/**
 * Where the pregnancy is, by gestational day: preconception before 14 (2w0d,
 * conception), early 14–27, pregnant 28–258, full_term 259–279 (37w0d–39w6d),
 * due_today 280, overdue 281–293, post_term from 294 (42w0d). The `full_term`
 * stage starts at 37w0d; ACOG's "full term" (see termLabel) means 39w0d–40w6d.
 */
export type PregnancyStage = 'preconception' | 'early' | 'pregnant' | 'full_term' | 'due_today' | 'overdue' | 'post_term';

export type PregnancyClock = {
  /** Days since the first day of the last period, or its equivalent; 280 on the due date. */
  gestationalDays: number;
  /** Completed weeks: floor(gestationalDays / 7). */
  week: number;
  /** Days into the current week, 0–6. */
  dayOfWeek: number;
  /** ACOG: 1 through 13w6d, 2 from 14w0d through 27w6d, 3 from 28w0d. */
  trimester: 1 | 2 | 3;
  /** Days from today to the due date; negative once it has passed. */
  daysToGo: number;
  /** Day since fertilization, counting the conception day (2w0d) as day 1; 0 or less before it. */
  babyDay: number;
  /** gestationalDays / 280, clamped to 0..1. */
  progress: number;
  stage: PregnancyStage;
  /** ACOG's name for the timing from 37w0d ("early term", "full term", "late term", "postterm"); null before. */
  termLabel: string | null;
};

/** The pregnancy on `today`, given its due date. Both are local dates. */
export function pregnancyClock(dueDate: ISODate, today: ISODate): PregnancyClock {
  assertISODate(dueDate);
  assertISODate(today);
  const daysToGo = daysBetween(today, dueDate);
  const gestationalDays = DUE_DATE_DAYS - daysToGo;
  const week = Math.floor(gestationalDays / 7);
  return {
    gestationalDays,
    week,
    dayOfWeek: gestationalDays - weeks(week),
    trimester: trimesterAt(gestationalDays),
    daysToGo,
    babyDay: gestationalDays - CONCEPTION_DAYS + 1,
    progress: Math.min(1, Math.max(0, gestationalDays / DUE_DATE_DAYS)),
    stage: stageAt(gestationalDays),
    termLabel: termLabelAt(gestationalDays),
  };
}

// ACOG's trimesters. The NHS starts the second trimester at 13w0d instead,
// so a UK variant would move the first boundary.
function trimesterAt(days: number): 1 | 2 | 3 {
  if (days < weeks(14)) return 1;
  if (days < weeks(28)) return 2;
  return 3;
}

function stageAt(days: number): PregnancyStage {
  if (days < CONCEPTION_DAYS) return 'preconception';
  if (days < weeks(4)) return 'early';
  if (days < weeks(37)) return 'pregnant';
  if (days < DUE_DATE_DAYS) return 'full_term';
  if (days === DUE_DATE_DAYS) return 'due_today';
  if (days < weeks(42)) return 'overdue';
  return 'post_term';
}

// ACOG Committee Opinion 579: early term 37w0d–38w6d, full term 39w0d–40w6d,
// late term 41w0d–41w6d, postterm from 42w0d.
function termLabelAt(days: number): string | null {
  if (days < weeks(37)) return null;
  if (days < weeks(39)) return 'early term';
  if (days < weeks(41)) return 'full term';
  if (days < weeks(42)) return 'late term';
  return 'postterm';
}

const FUTURE_DATE: Record<Exclude<DatingMethod, 'due_date'>, string> = {
  lmp: 'The first day of the last period can’t be in the future. Pick today or an earlier date.',
  conception: 'Conception can’t be in the future. Pick today or an earlier date.',
  ivf_day3: 'The transfer date can’t be in the future. Pick today or an earlier date.',
  ivf_day5: 'The transfer date can’t be in the future. Pick today or an earlier date.',
};

/**
 * Checks what someone entered on the dating screen. Returns a short message
 * saying what to change, or null when the input works. The rules: no future
 * dates for the last period, conception or a transfer; a due date from 4
 * weeks ago to 44 weeks from today; and a gestational age from 0 to 44 weeks.
 */
export function validateDatingInput(
  method: DatingMethod,
  date: ISODate,
  today: ISODate,
  cycleLength: number = DEFAULT_CYCLE_LENGTH,
): string | null {
  assertISODate(today);
  if (!isDatingMethod(method)) return 'Pick how you know your dates.';
  if (!isISODate(date)) return 'That date doesn’t look right. Check it and try again.';

  const daysAway = daysBetween(today, date);
  if (method === 'due_date') {
    if (daysAway < -weeks(4)) return 'That due date was more than 4 weeks ago. Check the date, especially the year.';
    if (daysAway > weeks(44)) return 'That due date is more than 44 weeks away. Check the date, especially the year.';
  } else {
    if (daysAway > 0) return FUTURE_DATE[method];
    if (method === 'lmp' && !isCycleLength(cycleLength)) {
      return `Cycle length should be ${MIN_CYCLE_LENGTH} to ${MAX_CYCLE_LENGTH} days. If you’re not sure, use ${DEFAULT_CYCLE_LENGTH}.`;
    }
  }

  const { gestationalDays } = pregnancyClock(dueDateFrom(method, date, cycleLength), today);
  if (gestationalDays < 0) {
    // Only a due date over 40 weeks away, or a recent period with a long
    // cycle, can land before week 0.
    return method === 'due_date'
      ? 'That due date is more than 40 weeks away. Check the date, especially the year.'
      : `With a ${cycleLength}-day cycle, that’s too recent to date a pregnancy from. Check the date and cycle length.`;
  }
  if (gestationalDays > weeks(44)) {
    return 'That date would put the pregnancy past 44 weeks. Check the date, especially the year.';
  }
  return null;
}

/** "12 weeks, 3 days", "1 week, 1 day", "20 weeks". Days past 6 carry into weeks; below 0 shows "0 weeks". */
export function formatGestationalAge(week: number, dayOfWeek: number): string {
  const total = Math.max(0, weeks(Math.trunc(week)) + Math.trunc(dayOfWeek));
  const fullWeeks = Math.floor(total / 7);
  const days = total % 7;
  const weekText = `${fullWeeks} ${fullWeeks === 1 ? 'week' : 'weeks'}`;
  return days === 0 ? weekText : `${weekText}, ${days} ${days === 1 ? 'day' : 'days'}`;
}

function isCycleLength(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_CYCLE_LENGTH && value <= MAX_CYCLE_LENGTH;
}

/** A real calendar date written as YYYY-MM-DD (so not 2026-02-30). */
function isISODate(value: unknown): value is ISODate {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toISODate(parseISODate(value)) === value;
}

function assertISODate(value: ISODate): void {
  if (!isISODate(value)) throw new RangeError(`Expected a date as YYYY-MM-DD, got ${JSON.stringify(value)}`);
}
