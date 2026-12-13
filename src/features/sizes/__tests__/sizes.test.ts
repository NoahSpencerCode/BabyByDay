/// <reference types="jest" />
import art from '../art.generated.json';
import data from '../../../../content/sizes/weeks.json';
import { FIRST_FRUIT_WEEK, LAST_FRUIT_WEEK, babySize, crownRumpCm, formatLength, formatWeight, withArticle } from '../sizes';

type Row = {
  week: number;
  fruit: { name: string; article: string; lengthCm: number; widthCm: number; weightG: number | null; sources: string[] };
  baby: { lengthCm: number; measure: string; weightG: number | null; sources: string[] };
};
const rows = data as Row[];

describe('the weekly size table', () => {
  it('covers every week from the first fruit to week 42, once each', () => {
    const weeks = rows.map((r) => r.week).sort((a, b) => a - b);
    expect(weeks[0]).toBe(FIRST_FRUIT_WEEK);
    expect(weeks[weeks.length - 1]).toBe(42);
    expect(new Set(weeks).size).toBe(weeks.length);
    expect(weeks.length).toBe(42 - FIRST_FRUIT_WEEK + 1);
  });

  it('gives every fruit a real size, an article and at least one source', () => {
    for (const row of rows) {
      expect(row.fruit.name.trim().length).toBeGreaterThan(0);
      expect(['a', 'an']).toContain(row.fruit.article);
      expect(row.fruit.lengthCm).toBeGreaterThan(0);
      expect(row.fruit.widthCm).toBeGreaterThan(0);
      expect(row.fruit.widthCm).toBeLessThanOrEqual(row.fruit.lengthCm * 1.25);
      expect(row.fruit.sources.length).toBeGreaterThan(0);
      expect(row.baby.sources.length).toBeGreaterThan(0);
      for (const url of [...row.fruit.sources, ...row.baby.sources]) expect(url).toMatch(/^https?:\/\//);
    }
  });

  it('uses "an" before vowel sounds', () => {
    for (const row of rows) {
      const vowel = /^[aeiou]/i.test(row.fruit.name);
      if (vowel) expect(row.fruit.article).toBe('an');
    }
  });

  it('never has the baby shrink: length within one way of measuring, and weight', () => {
    let lastWeight = 0;
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1], rows[i]];
      if (a.baby.measure === b.baby.measure) expect(b.baby.lengthCm).toBeGreaterThanOrEqual(a.baby.lengthCm);
      if (b.baby.weightG !== null) {
        expect(b.baby.weightG).toBeGreaterThanOrEqual(lastWeight);
        lastWeight = b.baby.weightG;
      }
    }
  });

  it('matches the baby by length while it is measured head to bottom (weeks 5–19), and by weight from week 20', () => {
    for (const row of rows) {
      if (row.week >= 5 && row.week <= 19) {
        const ratio = row.fruit.lengthCm / row.baby.lengthCm;
        expect(ratio).toBeGreaterThan(0.45);
        expect(ratio).toBeLessThan(2.2);
      }
      if (row.week >= 20 && row.fruit.weightG && row.baby.weightG) {
        const ratio = row.fruit.weightG / row.baby.weightG;
        expect(ratio).toBeGreaterThan(0.85);
        expect(ratio).toBeLessThan(1.2);
      }
    }
  });
});

describe('babySize', () => {
  it('has nothing to compare before the first fruit week', () => {
    expect(babySize(0)).toBeNull();
    expect(babySize(FIRST_FRUIT_WEEK * 7 - 1)).toBeNull();
  });

  it('follows the Robinson & Fleming formula between weeks 6 and 13', () => {
    // 12w0d = 84 days: ((84 − 23.73) / 8.052)² ≈ 56.0 mm.
    expect(crownRumpCm(84)).toBeCloseTo(5.6, 1);
    expect(babySize(84)!.lengthCm).toBeCloseTo(5.6, 1);
  });

  it('eases between weeks within a week', () => {
    const start = babySize(28 * 7)!;
    const mid = babySize(28 * 7 + 3)!;
    const next = babySize(29 * 7)!;
    expect(mid.weightG!).toBeGreaterThan(start.weightG!);
    expect(mid.weightG!).toBeLessThan(next.weightG!);
  });

  it('measures head to heel from week 20', () => {
    expect(babySize(20 * 7)!.measure).toBe('crown-heel');
    expect(babySize(30 * 7)!.measure).toBe('crown-heel');
  });

  it('keeps the last fruit after week 42', () => {
    expect(babySize(44 * 7)!.week).toBe(LAST_FRUIT_WEEK);
  });
});

describe('the art', () => {
  type Entry = { framing: string; fruit: string; thumb: string; baby?: { framing: string; art: Record<string, string>; thumb: string } };
  const entries = art.weeks as Record<string, Entry>;
  const framings = art.framings as Record<string, { hands: Record<string, string> }>;

  it('has a fruit picture for every week', () => {
    for (const row of rows) {
      const entry = entries[String(row.week)];
      expect(entry).toBeDefined();
      expect(entry.fruit).toMatch(/^\/art\/fruit\/week-\d+\.[0-9a-f]{10}\.webp$/);
      expect(framings[entry.framing]).toBeDefined();
    }
  });

  it('has a baby drawing for every week, in all four skin tones', () => {
    for (const row of rows) {
      const baby = entries[String(row.week)].baby;
      expect(baby).toBeDefined();
      expect(framings[baby!.framing]).toBeDefined();
      for (const tone of ['light', 'medium', 'tan', 'deep']) {
        expect(baby!.art[tone]).toMatch(/^\/art\/baby\/week-\d+(-[a-z]+)?\.[0-9a-f]{10}\.webp$/);
        expect(framings[baby!.framing].hands[tone]).toBeDefined();
      }
    }
  });

  it('never compares the baby to bananas', () => {
    for (const row of rows) expect(row.fruit.name).not.toMatch(/banana/i);
  });
});

describe('formatting', () => {
  it('formats lengths', () => {
    expect(formatLength(0.25, 'metric')).toBe('2.5 mm');
    expect(formatLength(0.015, 'metric')).toBe('0.15 mm');
    expect(formatLength(0.02, 'metric')).toBe('0.2 mm');
    expect(formatLength(0.015, 'imperial')).toBe('0.15 mm');
    expect(formatLength(5.4, 'metric')).toBe('5.4 cm');
    expect(formatLength(51.2, 'metric')).toBe('51 cm');
    expect(formatLength(10.1, 'imperial')).toBe('4.0 in');
    expect(formatLength(51.2, 'imperial')).toBe('20 in');
  });

  it('formats weights', () => {
    expect(formatWeight(14, 'metric')).toBe('14 g');
    expect(formatWeight(1189, 'metric')).toBe('1.19 kg');
    expect(formatWeight(1000, 'metric')).toBe('1 kg');
    expect(formatWeight(70, 'imperial')).toBe('2.5 oz');
    expect(formatWeight(3617, 'imperial')).toBe('8 lb');
    expect(formatWeight(1189, 'imperial')).toBe('2 lb 10 oz');
  });

  it('puts an article before a fruit', () => {
    expect(withArticle({ name: 'avocado', article: 'an' } as never)).toBe('an avocado');
  });
});
