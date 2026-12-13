/// <reference types="jest" />
import { birthOdds, hourOdds, starSign } from '../birthday';
import { PREDICTORS, REFERENCES } from '../catalog';
import type { Family } from '../family';
import { BIRTH_SIZE, chineseChart, mayan, twinChance } from '../fun';
import { EYE_LOCUS, predictBlood, predictColorBlindness, predictEyes, predictHeight, predictLeftHanded, predictRedHair } from '../genetics';
import { child, populationPrior, total } from '../inherit';

const family = (people: Family['people']): Family => ({ people });
const near = (a: number, b: number, tolerance = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tolerance);

describe('the inheritance engine', () => {
  it('gives population genotypes that add up to 1', () => {
    near(total(populationPrior(EYE_LOCUS)), 1);
  });

  it('passes one copy from each parent', () => {
    expect(child(EYE_LOCUS, { AA: 1 }, { GG: 1 })).toEqual({ AA: 0, AG: 1, GG: 0 });
    const kids = child(EYE_LOCUS, { AG: 1 }, { AG: 1 });
    near(kids.AA, 0.25);
    near(kids.AG, 0.5);
    near(kids.GG, 0.25);
  });
});

describe('genetic predictors', () => {
  it('makes blue eyes likely, but never certain, for two blue-eyed parents', () => {
    const { chances } = predictEyes(family({ mother: { eyes: 'blue' }, father: { eyes: 'blue' } }));
    near(total(chances), 1);
    expect(chances.blue).toBeGreaterThan(0.6);
    expect(chances.brown).toBeGreaterThan(0);
    expect(chances.brown).toBeLessThan(0.1);
  });

  it('uses grandparents to find hidden carriers', () => {
    const plain = predictEyes(family({ mother: { eyes: 'brown' }, father: { eyes: 'blue' } })).chances.blue;
    const withBlueGrandma = predictEyes(family({ mother: { eyes: 'brown' }, motherMom: { eyes: 'blue' }, father: { eyes: 'blue' } })).chances.blue;
    expect(withBlueGrandma).toBeGreaterThan(plain);
  });

  it('follows the blood type rules', () => {
    const oo = predictBlood(family({ mother: { blood: 'O' }, father: { blood: 'O' } }));
    near(oo.abo.chances.O, 1);
    const abo = predictBlood(family({ mother: { blood: 'AB' }, father: { blood: 'O' } }));
    near(abo.abo.chances.A, 0.5);
    near(abo.abo.chances.B, 0.5);
    near(total(abo.combined), 1);
    const rh = predictBlood(family({ mother: { rhNegative: true }, father: { rhNegative: true } }));
    near(rh.rh.chances.neg, 1);
  });

  it('flags answers that the simple rules can’t explain', () => {
    const odd = predictBlood(family({ mother: { blood: 'AB' }, motherMom: { blood: 'O' }, motherDad: { blood: 'O' } }));
    expect(odd.abo.conflict).toBe(true);
  });

  it('gives red hair a quarter chance when both parents carry it', () => {
    const redheads = predictRedHair(family({ mother: { redHair: true }, father: { redHair: true } }));
    expect(redheads.chances.red).toBeGreaterThan(0.5);
    const none = predictRedHair(family({}));
    expect(none.chances.red).toBeGreaterThan(0.03);
    expect(none.chances.red).toBeLessThan(0.07);
  });

  it('passes color blindness through the mother to half her sons', () => {
    const carrier = predictColorBlindness(family({ mother: { colorBlind: false }, motherDad: { colorBlind: true }, father: { colorBlind: false } }));
    near(carrier.son, 0.5);
    near(carrier.daughter, 0);
    near(carrier.daughterCarrier, 0.5);
  });

  it('uses the family-study numbers for handedness', () => {
    near(predictLeftHanded(family({ mother: { leftHanded: true }, father: { leftHanded: true } })).chance, 0.261);
    near(predictLeftHanded(family({ mother: { leftHanded: false }, father: { leftHanded: false } })).chance, 0.095);
  });

  it('works out mid-parental height', () => {
    const h = predictHeight(family({ mother: { heightCm: 165 }, father: { heightCm: 180 } }));
    near(h!.boy.center, 179);
    near(h!.girl.center, 166);
    expect(predictHeight(family({ mother: { heightCm: 165 } }))).toBeNull();
  });
});

describe('birthday odds', () => {
  const odds = birthOdds('2027-06-01', '2026-12-13');

  it('adds up to 1 and puts about 1 in 20 births on the due date', () => {
    near(odds.days.reduce((s, d) => s + d.chance, 0), 1, 1e-6);
    expect(odds.onDueDate).toBeGreaterThan(0.04);
    expect(odds.onDueDate).toBeLessThan(0.06);
    expect(odds.withinAWeek).toBeGreaterThan(0.6);
    expect(odds.withinAWeek).toBeLessThan(0.7);
  });

  it('updates as the days pass', () => {
    const later = birthOdds('2027-06-01', '2027-06-05');
    expect(later.days[0].date).toBe('2027-06-05');
    expect(later.next72Hours).toBeGreaterThan(odds.next72Hours);
    near(later.days.reduce((s, d) => s + d.chance, 0), 1, 1e-6);
  });

  it('names star signs at their edges', () => {
    expect(starSign('2027-01-19')).toBe('Capricorn');
    expect(starSign('2027-01-20')).toBe('Aquarius');
    expect(starSign('2027-03-21')).toBe('Aries');
    expect(starSign('2027-12-22')).toBe('Capricorn');
  });

  it('peaks in the small hours', () => {
    const hours = hourOdds();
    near(hours.reduce((a, b) => a + b, 0), 1, 1e-9);
    expect(hours.indexOf(Math.max(...hours))).toBe(4);
  });
});

describe('fun and statistics', () => {
  it('follows the Mayan odd/even rule', () => {
    expect(mayan(30, '2026-04-10')).toBe('girl');
    expect(mayan(31, '2026-04-10')).toBe('boy');
  });

  it('reads the Chinese chart for a lunar age it covers', () => {
    const result = chineseChart(30, '2026-04-10');
    expect(chineseChart(undefined, '2026-04-10')).toBeNull();
    expect(chineseChart(50, '2026-04-10')).toBeNull();
    expect(result).not.toBeNull();
    expect(result!.lunarAge).toBeGreaterThanOrEqual(18);
    expect(['girl', 'boy']).toContain(result!.answer);
  });

  it('doubles fraternal twins with twins in the family', () => {
    const base = twinChance(32, false).chance;
    const family = twinChance(32, true).chance;
    near(base, 0.0332, 1e-6);
    expect(family).toBeGreaterThan(base * 1.8);
  });

  it('keeps WHO birth sizes in order', () => {
    for (const s of [BIRTH_SIZE.boy, BIRTH_SIZE.girl]) {
      expect(s.weightKg[0]).toBeLessThan(s.weightKg[1]);
      expect(s.lengthCm[1]).toBeLessThan(s.lengthCm[2]);
    }
  });

  it('cites a known source for every predictor', () => {
    for (const p of PREDICTORS) for (const key of p.sources) expect(REFERENCES[key]).toBeDefined();
    for (const ref of Object.values(REFERENCES)) expect(ref.url).toMatch(/^https:\/\//);
  });
});
