import { FIRST_FRUIT_WEEK, LAST_FRUIT_WEEK, babySize, crownRumpCm, formatLength, formatWeight, withArticle } from '../sizes';

describe('babySize', () => {
  it('has nothing to compare before week 4', () => {
    expect(babySize(0)).toBeNull();
    expect(babySize(27)).toBeNull();
  });

  it('gives every week from 4 to 40 a fruit, with sizes that never shrink', () => {
    let lastLength = 0;
    let lastWeight = 0;
    for (let week = FIRST_FRUIT_WEEK; week <= LAST_FRUIT_WEEK; week++) {
      const size = babySize(week * 7);
      expect(size).not.toBeNull();
      expect(size!.week).toBe(week);
      expect(size!.fruit.name.length).toBeGreaterThan(0);
      expect(size!.lengthCm).toBeGreaterThan(lastLength * 0.98);
      if (size!.weightG !== null) {
        expect(size!.weightG).toBeGreaterThanOrEqual(lastWeight);
        lastWeight = size!.weightG;
      }
      lastLength = size!.lengthCm;
    }
  });

  it('uses the Robinson & Fleming formula between weeks 6 and 13', () => {
    // 12w0d = 84 days: ((84 - 23.73) / 8.052)² ≈ 56.0 mm.
    expect(crownRumpCm(84)).toBeCloseTo(5.6, 1);
    expect(babySize(84)!.lengthCm).toBeCloseTo(5.6, 1);
    expect(babySize(84)!.fruit.name).toBe('passion fruit');
  });

  it('switches to head-to-heel length at week 20', () => {
    expect(babySize(19 * 7)!.measure).toBe('crown-rump');
    expect(babySize(20 * 7)!.measure).toBe('crown-heel');
    expect(babySize(20 * 7)!.lengthCm).toBeCloseTo(25.6, 1);
  });

  it('eases weight through the week (WHO 50th percentile from week 20)', () => {
    const start = babySize(28 * 7)!.weightG!;
    const mid = babySize(28 * 7 + 3)!.weightG!;
    const next = babySize(29 * 7)!.weightG!;
    expect(start).toBe(1189);
    expect(mid).toBeGreaterThan(start);
    expect(mid).toBeLessThan(next);
  });

  it('stays at the week-40 fruit after the due date', () => {
    expect(babySize(41 * 7 + 2)!.week).toBe(40);
    expect(babySize(41 * 7 + 2)!.fruit.name).toBe('small jackfruit');
  });
});

describe('formatting', () => {
  it('formats lengths', () => {
    expect(formatLength(0.25, 'metric')).toBe('2.5 mm');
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

  it('picks the right article', () => {
    expect(withArticle(babySize(17 * 7)!.fruit)).toBe('an avocado');
    expect(withArticle(babySize(12 * 7)!.fruit)).toBe('a passion fruit');
  });
});
