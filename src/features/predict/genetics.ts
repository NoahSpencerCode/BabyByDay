import type { Family, PersonId, Traits } from './family';
import { normalize, predictChild, type Dist, type Locus, type Person } from './inherit';

/**
 * The genetic predictors. Each one is a simple, published model; the numbers and their sources
 * are listed in catalog.ts and shown in the app. Results are chances, never certainties.
 */

type Side = { own: PersonId; mom: PersonId; dad: PersonId };
const MOTHER: Side = { own: 'mother', mom: 'motherMom', dad: 'motherDad' };
const FATHER: Side = { own: 'father', mom: 'fatherMom', dad: 'fatherDad' };

function side(family: Family, s: Side, read: (t: Traits) => string | undefined): Person {
  const at = (id: PersonId) => {
    const traits = family.people[id];
    return traits ? read(traits) : undefined;
  };
  return { own: at(s.own), mother: at(s.mom), father: at(s.dad) };
}

function bool(value: boolean | undefined, yes: string, no: string) {
  return value === undefined ? undefined : value ? yes : no;
}

/**
 * Eye color, from HERC2 rs12913832 (the main switch between brown and blue eyes). The chance of
 * each color for each genotype is from Sturm 2008's table (people of European descent). The G
 * (blue) allele is about 74% of copies in Europeans and far rarer elsewhere (dbSNP ALFA); 0.65 is a
 * middle value for the mixed US and UK populations.
 */
export const EYE_LOCUS: Locus = {
  alleles: ['A', 'G'],
  freq: { A: 0.35, G: 0.65 },
  penetrance: (g) =>
    ({
      AA: { brown: 0.85, green: 0.139, blue: 0.012 },
      AG: { brown: 0.555, green: 0.375, blue: 0.07 },
      GG: { brown: 0.007, green: 0.271, blue: 0.722 },
    })[g] as Dist,
};

/**
 * Red hair: about 9 in 10 red-haired people carry two MC1R variants (Morgan 2018, UK Biobank),
 * so it acts mostly recessive. Strong "R" variants are about 1 in 5 copies in the UK; with these
 * numbers about 4.7% of people have red hair, as in the UK Biobank (4.6%).
 */
export const RED_HAIR_LOCUS: Locus = {
  alleles: ['N', 'R'],
  freq: { N: 0.8, R: 0.2 },
  penetrance: (g) =>
    ({
      NN: { red: 0.005, other: 0.995 },
      NR: { red: 0.03, other: 0.97 },
      RR: { red: 0.8, other: 0.2 },
    })[g] as Dist,
};

/**
 * ABO blood groups: A and B are co-dominant, O is recessive. Allele frequencies fit US blood
 * type shares (O 44%, A 42%, B 10%, AB 4%; Stanford Blood Center). Rare exceptions exist (cis-AB,
 * the Bombay type), so the app never calls a result impossible.
 */
export const ABO_LOCUS: Locus = {
  alleles: ['A', 'B', 'O'],
  freq: { A: 0.27, B: 0.07, O: 0.66 },
  penetrance: (g) => {
    const group = g === 'AB' ? 'AB' : g.includes('A') ? 'A' : g.includes('B') ? 'B' : 'O';
    return { [group]: 1 };
  },
};

/** Rh(D): positive is dominant; Rh negative (about 14% in the US) means two copies of d. */
export const RH_LOCUS: Locus = {
  alleles: ['D', 'd'],
  freq: { D: 0.62, d: 0.38 },
  penetrance: (g) => (g === 'dd' ? { neg: 1 } : { pos: 1 }) as Dist,
};

/**
 * Digesting milk as an adult (lactase persistence) is dominant (MedlinePlus Genetics). How common
 * it is depends a lot on ancestry: about 95% of Northern Europeans, far fewer in East Asia.
 */
export const MILK_LOCUS: Locus = {
  alleles: ['P', 'n'],
  freq: { P: 0.5, n: 0.5 },
  penetrance: (g) =>
    ({
      PP: { yes: 0.97, no: 0.03 },
      Pn: { yes: 0.95, no: 0.05 },
      nn: { yes: 0.05, no: 0.95 },
    })[g] as Dist,
};

/**
 * Tasting bitterness (TAS2R38, the "PTC" gene): tasting is mostly dominant, and about 70% of
 * people of European descent are tasters (Guo & Reed 2001).
 */
export const BITTER_LOCUS: Locus = {
  alleles: ['T', 't'],
  freq: { T: 0.45, t: 0.55 },
  penetrance: (g) =>
    ({
      TT: { yes: 0.97, no: 0.03 },
      Tt: { yes: 0.85, no: 0.15 },
      tt: { yes: 0.1, no: 0.9 },
    })[g] as Dist,
};

export type Prediction = {
  chances: Dist;
  /** How many of the six people had an answer. */
  answered: number;
  /** Some answers can't all be right under the simple model. */
  conflict: boolean;
};

function run(locus: Locus, family: Family, read: (t: Traits) => string | undefined): Prediction {
  const mother = side(family, MOTHER, read);
  const father = side(family, FATHER, read);
  const answered = [mother.own, mother.mother, mother.father, father.own, father.mother, father.father].filter((v) => v !== undefined).length;
  const { chances, conflict } = predictChild(locus, mother, father);
  return { chances, answered, conflict };
}

export const predictEyes = (family: Family) => run(EYE_LOCUS, family, (t) => t.eyes);
export const predictRedHair = (family: Family) => run(RED_HAIR_LOCUS, family, (t) => bool(t.redHair, 'red', 'other'));
export const predictMilk = (family: Family) => run(MILK_LOCUS, family, (t) => bool(t.digestsMilk, 'yes', 'no'));
export const predictBitter = (family: Family) => run(BITTER_LOCUS, family, (t) => bool(t.bitterTaster, 'yes', 'no'));

export function predictBlood(family: Family) {
  const abo = run(ABO_LOCUS, family, (t) => t.blood);
  const rh = run(RH_LOCUS, family, (t) => bool(t.rhNegative, 'neg', 'pos'));
  const combined: Dist = {};
  for (const [group, p] of Object.entries(abo.chances)) {
    for (const [sign, q] of Object.entries(rh.chances)) combined[`${group}${sign === 'pos' ? '+' : '−'}`] = p * q;
  }
  return { abo, rh, combined: normalize(combined) };
}

/**
 * Red–green color blindness is carried on the X chromosome (MedlinePlus Genetics): about 1 in 12
 * men and 1 in 200 women of Northern European descent. Sons get their only X from their mother;
 * daughters get one X from each parent, so a daughter is color blind only if both pass it on.
 */
export const COLOR_BLIND_ALLELE = 0.08;

export function predictColorBlindness(family: Family) {
  const q = COLOR_BLIND_ALLELE;
  const p = family.people;
  // Chance the mother passes on a color-blind X, from her genotype (CC, Cc or cc).
  let mom: Dist;
  const fromHerDad = p.motherDad?.colorBlind === undefined ? q : p.motherDad.colorBlind ? 1 : 0;
  const herMom = p.motherMom?.colorBlind;
  // Her mother's X: affected (cc) passes c; unaffected is CC or Cc in population proportions.
  const carrierGivenUnaffected = (2 * q * (1 - q)) / ((1 - q) ** 2 + 2 * q * (1 - q));
  const fromHerMom = herMom === undefined ? q : herMom ? 1 : carrierGivenUnaffected / 2;
  mom = {
    CC: (1 - fromHerDad) * (1 - fromHerMom),
    Cc: fromHerDad * (1 - fromHerMom) + (1 - fromHerDad) * fromHerMom,
    cc: fromHerDad * fromHerMom,
  };
  const own = p.mother?.colorBlind;
  let conflict = false;
  if (own !== undefined) {
    const observed = own ? { CC: 0, Cc: 0, cc: mom.cc } : { CC: mom.CC, Cc: mom.Cc, cc: 0 };
    if (observed.CC + observed.Cc + observed.cc > 0) mom = normalize(observed);
    else {
      conflict = true;
      mom = own ? { CC: 0, Cc: 0, cc: 1 } : normalize({ CC: (1 - q) ** 2, Cc: 2 * q * (1 - q), cc: 0 });
    }
  }
  const passesOn = mom.Cc * 0.5 + mom.cc;
  const dad = p.father?.colorBlind;
  const dadPasses = dad === undefined ? q : dad ? 1 : 0;
  return {
    son: passesOn,
    daughter: passesOn * dadPasses,
    daughterCarrier: passesOn * (1 - dadPasses) + (1 - passesOn) * dadPasses,
    conflict,
  };
}

/**
 * Left-handedness runs in families, but it isn't a single gene. The chances by how many parents are
 * left-handed are McManus & Bryden's pooled family studies (as tabulated by Corballis 2009); about
 * 1 in 10 people overall (Papadatou-Pastou 2020).
 */
export const LEFT_HANDED = { none: 0.095, one: 0.195, both: 0.261, overall: 0.106 } as const;

export function predictLeftHanded(family: Family): { chance: number; known: boolean } {
  const m = family.people.mother?.leftHanded;
  const f = family.people.father?.leftHanded;
  if (m === undefined || f === undefined) return { chance: LEFT_HANDED.overall, known: false };
  const lefts = Number(m) + Number(f);
  return { chance: lefts === 0 ? LEFT_HANDED.none : lefts === 1 ? LEFT_HANDED.one : LEFT_HANDED.both, known: true };
}

/**
 * Adult height from the parents' heights ("mid-parental height", Tanner 1970, as used in the MSD
 * Manual): the average of the parents' heights, plus 6.5 cm for a boy or minus 6.5 cm for a girl.
 * About 95% of children end up within 8.5 cm of it.
 */
export const HEIGHT = { sexShift: 6.5, range: 8.5 } as const;

export function predictHeight(family: Family) {
  const m = family.people.mother?.heightCm;
  const f = family.people.father?.heightCm;
  if (!m || !f) return null;
  const mid = (m + f) / 2;
  const span = (center: number) => ({ center, low: center - HEIGHT.range, high: center + HEIGHT.range });
  return { boy: span(mid + HEIGHT.sexShift), girl: span(mid - HEIGHT.sexShift) };
}
