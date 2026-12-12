/// <reference types="node" />
import { execFile } from 'node:child_process';
import path from 'node:path';

import { beforeAll, describe, expect, it } from '@jest/globals';

import { addDays, daysBetween } from '@/lib/dates';

import {
  DATING_METHODS,
  dueDateFrom,
  formatGestationalAge,
  isDatingMethod,
  pregnancyClock,
  validateDatingInput,
  type DatingMethod,
  type PregnancyStage,
} from '../dating';

const DUE = '2027-01-15';

/** The clock on the day a pregnancy due 2027-01-15 is `days` days along. */
const clockAt = (days: number) => pregnancyClock(DUE, addDays(DUE, days - 280));

// Validation messages used more than once.
const BAD_DATE = 'That date doesn’t look right. Check it and try again.';
const CYCLE = 'Cycle length should be 21 to 45 days. If you’re not sure, use 28.';
const FUTURE_TRANSFER = 'The transfer date can’t be in the future. Pick today or an earlier date.';
const PAST_44_WEEKS = 'That date would put the pregnancy past 44 weeks. Check the date, especially the year.';
const DUE_OVER_40_WEEKS = 'That due date is more than 40 weeks away. Check the date, especially the year.';

describe('dueDateFrom', () => {
  it('keeps a due date as it is', () => {
    expect(dueDateFrom('due_date', '2027-03-14')).toBe('2027-03-14');
  });

  it("adds 280 days to the first day of the last period (Naegele's rule)", () => {
    expect(dueDateFrom('lmp', '2026-01-01')).toBe('2026-10-08');
  });

  it("counts 280 real days, not Naegele's calendar shortcut", () => {
    // +1 year, -3 months, +7 days would give 2027-02-27, but February is short.
    expect(dueDateFrom('lmp', '2026-05-20')).toBe('2027-02-24');
  });

  it('moves the due date by the difference between the cycle length and 28 days', () => {
    expect(dueDateFrom('lmp', '2026-01-01', 28)).toBe('2026-10-08');
    expect(dueDateFrom('lmp', '2026-01-01', 35)).toBe('2026-10-15');
    expect(dueDateFrom('lmp', '2026-01-01', 21)).toBe('2026-10-01');
    expect(dueDateFrom('lmp', '2026-01-01', 45)).toBe('2026-10-25');
  });

  it('adds 266 days to conception', () => {
    expect(dueDateFrom('conception', '2026-03-14')).toBe('2026-12-05');
  });

  it('adds 261 days to a day-5 transfer and 263 days to a day-3 transfer (ACOG CO 700)', () => {
    expect(dueDateFrom('ivf_day5', '2026-06-01')).toBe('2027-02-17');
    expect(dueDateFrom('ivf_day3', '2026-06-01')).toBe('2027-02-19');
  });

  it("dates IVF from fertilization: the transfer date minus the embryo's age", () => {
    expect(dueDateFrom('ivf_day5', '2026-06-01')).toBe(dueDateFrom('conception', '2026-05-27'));
    expect(dueDateFrom('ivf_day3', '2026-06-01')).toBe(dueDateFrom('conception', '2026-05-29'));
  });

  it('ignores the cycle length for every method except the last period', () => {
    expect(dueDateFrom('due_date', '2027-03-14', 35)).toBe('2027-03-14');
    expect(dueDateFrom('conception', '2026-03-14', 35)).toBe('2026-12-05');
    expect(dueDateFrom('ivf_day5', '2026-06-01', 99)).toBe('2027-02-17');
  });

  it('throws on malformed input', () => {
    expect(() => dueDateFrom('lmp', '2026-02-30')).toThrow(RangeError);
    expect(() => dueDateFrom('lmp', '2026-1-5')).toThrow(RangeError);
    expect(() => dueDateFrom('lmp', '2026-01-01', 20)).toThrow(RangeError);
    expect(() => dueDateFrom('lmp', '2026-01-01', 28.5)).toThrow(RangeError);
    expect(() => dueDateFrom('guess' as DatingMethod, '2026-01-01')).toThrow(RangeError);
  });
});

describe('dating methods', () => {
  it('are the five the database accepts', () => {
    expect(DATING_METHODS).toEqual(['due_date', 'lmp', 'conception', 'ivf_day3', 'ivf_day5']);
    expect(DATING_METHODS.every(isDatingMethod)).toBe(true);
    expect(isDatingMethod('ivf_day4')).toBe(false);
    expect(isDatingMethod(null)).toBe(false);
  });
});

describe('leap years', () => {
  it('count February 29 as a day', () => {
    expect(dueDateFrom('lmp', '2024-01-01')).toBe('2024-10-07'); // leap year
    expect(dueDateFrom('lmp', '2025-01-01')).toBe('2025-10-08'); // common year
    expect(dueDateFrom('lmp', '2023-09-01')).toBe('2024-06-07'); // across 2024-02-29
  });

  it('work from and to February 29', () => {
    expect(dueDateFrom('lmp', '2024-02-29')).toBe('2024-12-05');
    expect(dueDateFrom('lmp', '2027-05-25')).toBe('2028-02-29');
  });

  it('count the days to go across February 29', () => {
    expect(pregnancyClock('2024-03-15', '2024-02-28').daysToGo).toBe(16);
    expect(pregnancyClock('2028-03-01', '2028-02-28').daysToGo).toBe(2);
    expect(pregnancyClock('2027-03-01', '2027-02-28').daysToGo).toBe(1);
  });

  it('allow February 29 only when it exists', () => {
    expect(validateDatingInput('lmp', '2024-02-29', '2024-06-01')).toBeNull();
    expect(validateDatingInput('lmp', '2025-02-29', '2025-06-01')).toBe(BAD_DATE);
  });
});

describe('pregnancyClock', () => {
  it('reads a hand-checked day: 12 weeks 3 days on 2026-07-06, due 2027-01-15', () => {
    expect(pregnancyClock('2027-01-15', '2026-07-06')).toEqual({
      gestationalDays: 87,
      week: 12,
      dayOfWeek: 3,
      trimester: 1,
      daysToGo: 193,
      babyDay: 74,
      progress: 87 / 280,
      stage: 'pregnant',
      termLabel: null,
    });
  });

  it('is exactly 40 weeks on the due date', () => {
    expect(pregnancyClock(DUE, DUE)).toEqual({
      gestationalDays: 280,
      week: 40,
      dayOfWeek: 0,
      trimester: 3,
      daysToGo: 0,
      babyDay: 267,
      progress: 1,
      stage: 'due_today',
      termLabel: 'full term',
    });
  });

  it('counts the days to go below zero after the due date', () => {
    expect(pregnancyClock(DUE, '2027-01-20')).toMatchObject({ daysToGo: -5, gestationalDays: 285 });
  });

  it.each<[number, string, number, number, 1 | 2 | 3]>([
    [0, '0w0d', 0, 0, 1],
    [97, '13w6d', 13, 6, 1],
    [98, '14w0d', 14, 0, 2],
    [195, '27w6d', 27, 6, 2],
    [196, '28w0d', 28, 0, 3],
    [300, '42w6d', 42, 6, 3],
  ])('is in the right trimester on day %i (%s)', (days, _label, week, dayOfWeek, trimester) => {
    expect(clockAt(days)).toMatchObject({ gestationalDays: days, week, dayOfWeek, trimester });
  });

  it.each<[number, string, PregnancyStage, string | null]>([
    [-3, 'before the period', 'preconception', null],
    [0, '0w0d', 'preconception', null],
    [13, '1w6d', 'preconception', null],
    [14, '2w0d, conception', 'early', null],
    [27, '3w6d', 'early', null],
    [28, '4w0d', 'pregnant', null],
    [258, '36w6d', 'pregnant', null],
    [259, '37w0d', 'full_term', 'early term'],
    [272, '38w6d', 'full_term', 'early term'],
    [273, '39w0d', 'full_term', 'full term'],
    [279, '39w6d', 'full_term', 'full term'],
    [280, '40w0d', 'due_today', 'full term'],
    [281, '40w1d', 'overdue', 'full term'],
    [286, '40w6d', 'overdue', 'full term'],
    [287, '41w0d', 'overdue', 'late term'],
    [293, '41w6d', 'overdue', 'late term'],
    [294, '42w0d', 'post_term', 'postterm'],
    [300, '42w6d', 'post_term', 'postterm'],
  ])('names day %i (%s): %s, %s', (days, _label, stage, termLabel) => {
    expect(clockAt(days)).toMatchObject({ gestationalDays: days, stage, termLabel });
  });

  it('keeps dayOfWeek within 0-6 before day 0', () => {
    expect(clockAt(-3)).toMatchObject({ gestationalDays: -3, week: -1, dayOfWeek: 4 });
    expect(clockAt(-7)).toMatchObject({ week: -1, dayOfWeek: 0 });
  });

  it('keeps progress between 0 and 1', () => {
    expect(clockAt(-3).progress).toBe(0);
    expect(clockAt(0).progress).toBe(0);
    expect(clockAt(140).progress).toBe(0.5);
    expect(clockAt(300).progress).toBe(1);
  });

  it('throws on malformed dates', () => {
    expect(() => pregnancyClock('2027-01-32', '2026-07-06')).toThrow(RangeError);
    expect(() => pregnancyClock(DUE, 'today')).toThrow(RangeError);
  });
});

describe('babyDay', () => {
  it('is day 1 on the day of conception (2w0d)', () => {
    expect(clockAt(14).babyDay).toBe(1);
  });

  it('is 0 the day before, and negative earlier', () => {
    expect(clockAt(13).babyDay).toBe(0);
    expect(clockAt(0).babyDay).toBe(-13);
  });

  it('is day 267 on the due date', () => {
    expect(clockAt(280).babyDay).toBe(267);
  });

  it('matches the date entered for each method', () => {
    const on = (method: DatingMethod, date: string) => pregnancyClock(dueDateFrom(method, date), date);
    expect(on('lmp', '2026-01-01')).toMatchObject({ gestationalDays: 0, babyDay: -13 });
    expect(on('conception', '2026-03-14')).toMatchObject({ gestationalDays: 14, babyDay: 1 });
    // A day-3 embryo is on its 4th day since fertilization, a day-5 embryo on its 6th.
    expect(on('ivf_day3', '2026-06-01')).toMatchObject({ gestationalDays: 17, babyDay: 4 });
    expect(on('ivf_day5', '2026-06-01')).toMatchObject({ gestationalDays: 19, babyDay: 6 });
    expect(on('due_date', '2026-06-01')).toMatchObject({ gestationalDays: 280, babyDay: 267 });
  });
});

describe('validateDatingInput', () => {
  const TODAY = '2026-06-15';
  const day = (n: number) => addDays(TODAY, n);

  it.each<[DatingMethod, string, number | undefined, string]>([
    ['due_date', day(100), undefined, 'a due date in 100 days'],
    ['due_date', day(-28), undefined, 'a due date exactly 4 weeks ago (44w0d)'],
    ['due_date', day(280), undefined, 'a due date exactly 40 weeks away (0w0d)'],
    ['lmp', TODAY, undefined, 'a period that started today'],
    ['lmp', day(-308), undefined, 'a period 44 weeks ago'],
    ['lmp', day(-7), 35, 'a period a week ago with a 35-day cycle (0w0d)'],
    ['lmp', day(-60), 21, 'the shortest cycle'],
    ['lmp', day(-60), 45, 'the longest cycle'],
    ['conception', TODAY, undefined, 'conception today'],
    ['conception', day(-294), undefined, 'conception 42 weeks ago (44w0d)'],
    ['conception', day(-10), 99, 'conception with a cycle length, which is ignored'],
    ['ivf_day3', day(-291), undefined, 'a day-3 transfer at 44w0d'],
    ['ivf_day5', TODAY, undefined, 'a day-5 transfer today'],
    ['ivf_day5', day(-289), undefined, 'a day-5 transfer at 44w0d'],
  ])('accepts %s on %s (cycle %s): %s', (method, date, cycleLength) => {
    expect(validateDatingInput(method, date, TODAY, cycleLength)).toBeNull();
  });

  it.each<[string, DatingMethod, string, number | undefined, string]>([
    ['an unknown method', 'weeks' as DatingMethod, TODAY, undefined, 'Pick how you know your dates.'],
    ['a date that does not exist', 'lmp', '2026-02-30', undefined, BAD_DATE],
    ['a date in another format', 'conception', '06/01/2026', undefined, BAD_DATE],
    ['an empty date', 'due_date', '', undefined, BAD_DATE],
    [
      'a due date more than 4 weeks ago',
      'due_date',
      day(-29),
      undefined,
      'That due date was more than 4 weeks ago. Check the date, especially the year.',
    ],
    [
      'a due date more than 44 weeks away',
      'due_date',
      day(309),
      undefined,
      'That due date is more than 44 weeks away. Check the date, especially the year.',
    ],
    ['a due date just over 40 weeks away (before 0w0d)', 'due_date', day(281), undefined, DUE_OVER_40_WEEKS],
    ['a due date exactly 44 weeks away (before 0w0d)', 'due_date', day(308), undefined, DUE_OVER_40_WEEKS],
    [
      'a last period in the future',
      'lmp',
      day(1),
      undefined,
      'The first day of the last period can’t be in the future. Pick today or an earlier date.',
    ],
    [
      'conception in the future',
      'conception',
      day(1),
      undefined,
      'Conception can’t be in the future. Pick today or an earlier date.',
    ],
    ['a day-3 transfer in the future', 'ivf_day3', day(1), undefined, FUTURE_TRANSFER],
    ['a day-5 transfer in the future', 'ivf_day5', day(1), undefined, FUTURE_TRANSFER],
    ['a cycle shorter than 21 days', 'lmp', day(-30), 20, CYCLE],
    ['a cycle longer than 45 days', 'lmp', day(-30), 46, CYCLE],
    ['a cycle that is not whole days', 'lmp', day(-30), 28.5, CYCLE],
    ['a cycle that is not a number', 'lmp', day(-30), Number.NaN, CYCLE],
    [
      'a period too recent for a long cycle (-4 days)',
      'lmp',
      day(-3),
      35,
      'With a 35-day cycle, that’s too recent to date a pregnancy from. Check the date and cycle length.',
    ],
    ['a last period 44 weeks and 1 day ago', 'lmp', day(-309), undefined, PAST_44_WEEKS],
    ['conception past 44w0d', 'conception', day(-295), undefined, PAST_44_WEEKS],
    ['a day-3 transfer past 44w0d', 'ivf_day3', day(-292), undefined, PAST_44_WEEKS],
    ['a day-5 transfer past 44w0d', 'ivf_day5', day(-290), undefined, PAST_44_WEEKS],
  ])('explains %s', (_case, method, date, cycleLength, message) => {
    expect(validateDatingInput(method, date, TODAY, cycleLength)).toBe(message);
  });

  it('throws if today is malformed, which is a bug rather than bad input', () => {
    expect(() => validateDatingInput('lmp', TODAY, '15/06/2026')).toThrow(RangeError);
  });
});

describe('formatGestationalAge', () => {
  it.each<[number, number, string]>([
    [12, 3, '12 weeks, 3 days'],
    [1, 1, '1 week, 1 day'],
    [20, 0, '20 weeks'],
    [1, 0, '1 week'],
    [0, 0, '0 weeks'],
    [0, 6, '0 weeks, 6 days'],
    [39, 2, '39 weeks, 2 days'],
  ])('reads %i weeks and %i days as "%s"', (week, dayOfWeek, text) => {
    expect(formatGestationalAge(week, dayOfWeek)).toBe(text);
  });

  it('formats a clock', () => {
    const { week, dayOfWeek } = pregnancyClock('2027-01-15', '2026-07-06');
    expect(formatGestationalAge(week, dayOfWeek)).toBe('12 weeks, 3 days');
  });

  it('carries extra days into weeks and never goes below 0', () => {
    expect(formatGestationalAge(12, 10)).toBe('13 weeks, 3 days');
    expect(formatGestationalAge(-1, 4)).toBe('0 weeks');
  });
});

// ---------------------------------------------------------------------------
// Daylight-saving time: a day around a clock change lasts 23 or 25 hours (or,
// in Santiago, starts at 01:00), and the dates must still count one per day.
// Jest sandboxes process.env, so TZ can't be changed from a test, and the
// machine's own zone may not observe DST (America/Phoenix, or UTC on CI). So
// the same checks run here and in child Node processes with TZ set.
// ---------------------------------------------------------------------------

/** Plain calendar arithmetic in UTC: what the local-date code must agree with. */
function utcAddDays(date: string, days: number): string {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, dayOfMonth + days)).toISOString().slice(0, 10);
}

type Call =
  | [fn: 'addDays', date: string, days: number]
  | [fn: 'daysBetween', from: string, to: string]
  | [fn: 'dueDateFrom', method: DatingMethod, date: string]
  | [fn: 'gestationalDays', dueDate: string, today: string];

const calls: Call[] = [];
const expected: (string | number)[] = [];
const check = (value: string | number, ...call: Call) => {
  calls.push(call);
  expected.push(value);
};

// Two days either side of every 2026 clock change, checked by hand. New York
// changes on Mar 8 and Nov 1, London on Mar 29 and Oct 25, Sydney on Apr 5 and
// Oct 4, and Santiago at midnight on Apr 5 and Sep 6 (2026-09-06 has no 00:00).
for (const [before, after] of [
  ['2026-03-07', '2026-03-09'],
  ['2026-10-31', '2026-11-02'],
  ['2026-03-28', '2026-03-30'],
  ['2026-10-24', '2026-10-26'],
  ['2026-04-04', '2026-04-06'],
  ['2026-10-03', '2026-10-05'],
  ['2026-09-05', '2026-09-07'],
]) {
  check(after, 'addDays', before, 2);
  check(before, 'addDays', after, -2);
  check(2, 'daysBetween', before, after);
  check(278, 'gestationalDays', after, before);
}
check('2026-09-06', 'addDays', '2026-09-05', 1);
check(1, 'daysBetween', '2026-09-06', '2026-09-07');
// Pregnancies that span every one of those changes.
check('2026-12-06', 'dueDateFrom', 'lmp', '2026-03-01');
check(0, 'gestationalDays', '2026-12-06', '2026-03-01');
check(280, 'gestationalDays', '2026-12-06', '2026-12-06');
check('2026-09-07', 'dueDateFrom', 'lmp', '2025-12-01');
check('2027-02-17', 'dueDateFrom', 'ivf_day5', '2026-06-01');
check('2024-12-05', 'dueDateFrom', 'lmp', '2024-02-29');
// Every day of 2026 against UTC arithmetic.
for (let i = 0; i < 365; i++) {
  const date = utcAddDays('2026-01-01', i);
  for (const n of [-7, -1, 1, 7, 266, 280]) {
    check(utcAddDays(date, n), 'addDays', date, n);
    check(n, 'daysBetween', date, utcAddDays(date, n));
  }
  check(140, 'gestationalDays', utcAddDays(date, 140), date);
}

const local = {
  addDays,
  daysBetween,
  dueDateFrom,
  gestationalDays: (dueDate: string, today: string) => pregnancyClock(dueDate, today).gestationalDays,
};

function mismatches(results: unknown[]) {
  return calls.flatMap((call, i) => (results[i] === expected[i] ? [] : [{ call, expected: expected[i], got: results[i] }]));
}

const SRC_DIR = path.resolve(__dirname, '../../..');

// Runs in a child Node process with TZ set: transpiles dates.ts and dating.ts
// with TypeScript, evaluates the calls read from stdin, prints JSON.
const CHILD_SCRIPT = `
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const srcDir = process.argv[1];
const modules = new Map();
function load(file) {
  if (!modules.has(file)) {
    const module = { exports: {} };
    modules.set(file, module);
    const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const local = (spec) =>
      spec.startsWith('@/') ? path.join(srcDir, spec.slice(2)) + '.ts'
        : spec.startsWith('.') ? path.resolve(path.dirname(file), spec) + '.ts' : null;
    const load_ = (spec) => (local(spec) ? load(local(spec)) : require(spec));
    new Function('exports', 'require', 'module', js)(module.exports, load_, module);
  }
  return modules.get(file).exports;
}
const dates = load(path.join(srcDir, 'lib/dates.ts'));
const dating = load(path.join(srcDir, 'features/pregnancy/dating.ts'));
const api = {
  addDays: dates.addDays,
  daysBetween: dates.daysBetween,
  dueDateFrom: dating.dueDateFrom,
  gestationalDays: (dueDate, today) => dating.pregnancyClock(dueDate, today).gestationalDays,
};
const calls = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify({
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  observesDst: new Date(2026, 0, 1).getTimezoneOffset() !== new Date(2026, 6, 1).getTimezoneOffset(),
  results: calls.map(([fn, ...args]) => api[fn](...args)),
}));
`;

type ZoneReport = { timeZone: string; observesDst: boolean; results: unknown[] };

function runInTimeZone(timeZone: string): Promise<ZoneReport> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      process.execPath,
      ['-e', CHILD_SCRIPT, SRC_DIR],
      { cwd: path.dirname(SRC_DIR), env: { ...process.env, TZ: timeZone }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(JSON.parse(stdout) as ZoneReport)),
    );
    child.stdin?.end(JSON.stringify(calls));
  });
}

const DST_ZONES = ['America/New_York', 'Europe/London', 'Australia/Sydney', 'America/Santiago'];

describe('daylight-saving time', () => {
  const reports = new Map<string, ZoneReport>();

  beforeAll(async () => {
    const all = await Promise.all(DST_ZONES.map(runInTimeZone));
    DST_ZONES.forEach((timeZone, i) => reports.set(timeZone, all[i]));
  }, 60_000);

  it("counts one calendar day per day in this machine's own time zone", () => {
    const results = calls.map(([fn, ...args]) => (local[fn] as (...a: unknown[]) => unknown)(...args));
    expect(mismatches(results)).toEqual([]);
  });

  describe.each(DST_ZONES)('in %s', (timeZone) => {
    it('really observes daylight-saving time', () => {
      expect(reports.get(timeZone)).toMatchObject({ timeZone, observesDst: true });
    });

    it('counts one calendar day per day across every clock change', () => {
      expect(reports.get(timeZone)?.results).toHaveLength(calls.length);
      expect(mismatches(reports.get(timeZone)?.results ?? [])).toEqual([]);
    });
  });
});
