/**
 * A small engine for traits carried by one gene: each person has two copies (a genotype), a child
 * gets one copy from each parent at random, and a genotype makes each look (phenotype) more or
 * less likely. Everything is a probability distribution, so a parent's genotype can be inferred
 * from what they look like and from their own parents, and a guess is never more certain than
 * the inputs allow.
 */

export type Dist = Record<string, number>;

export type Locus = {
  /** One letter per allele, in a fixed order. */
  alleles: readonly string[];
  /** How common each allele is in the population (sums to 1). */
  freq: Readonly<Record<string, number>>;
  /** For each genotype (two letters, in `alleles` order), how likely each phenotype is. */
  penetrance: (genotype: string) => Dist;
};

export function total(dist: Dist): number {
  return Object.values(dist).reduce((sum, p) => sum + p, 0);
}

export function normalize(dist: Dist): Dist {
  const sum = total(dist);
  if (sum <= 0) return dist;
  return Object.fromEntries(Object.entries(dist).map(([k, p]) => [k, p / sum]));
}

/** The two-letter name of a genotype, with its alleles in the locus's order. */
function genotypeOf(locus: Locus, a: string, b: string): string {
  return locus.alleles.indexOf(a) <= locus.alleles.indexOf(b) ? a + b : b + a;
}

export function genotypes(locus: Locus): string[] {
  const list: string[] = [];
  locus.alleles.forEach((a, i) => locus.alleles.slice(i).forEach((b) => list.push(a + b)));
  return list;
}

/** Genotype frequencies in the population (Hardy–Weinberg). */
export function populationPrior(locus: Locus): Dist {
  const dist: Dist = {};
  for (const g of genotypes(locus)) {
    const [a, b] = g;
    dist[g] = a === b ? locus.freq[a] ** 2 : 2 * locus.freq[a] * locus.freq[b];
  }
  return normalize(dist);
}

/** A child's genotype, given each parent's genotype distribution. */
export function child(locus: Locus, mother: Dist, father: Dist): Dist {
  const dist: Dist = Object.fromEntries(genotypes(locus).map((g) => [g, 0]));
  for (const [gm, pm] of Object.entries(mother)) {
    for (const [gf, pf] of Object.entries(father)) {
      for (const am of gm) {
        for (const af of gf) dist[genotypeOf(locus, am, af)] += pm * pf * 0.25;
      }
    }
  }
  return dist;
}

/** Updates a genotype distribution with what the person looks like. Null when they can't match. */
export function observe(locus: Locus, prior: Dist, phenotype: string | undefined): Dist | null {
  if (phenotype === undefined) return prior;
  const dist: Dist = {};
  for (const [g, p] of Object.entries(prior)) dist[g] = p * (locus.penetrance(g)[phenotype] ?? 0);
  return total(dist) > 0 ? normalize(dist) : null;
}

export type Person = { own?: string; mother?: string; father?: string };

/**
 * A person's likely genotype from what they and their parents look like. `conflict` is true when
 * the answers can't all be right under the simple model (a typo, adoption, a donor, or rare
 * genetics); then the person's own answer wins and their parents' answers are set aside.
 */
export function personGenotype(locus: Locus, person: Person): { dist: Dist; conflict: boolean } {
  const prior = populationPrior(locus);
  const knowsParents = person.mother !== undefined || person.father !== undefined;
  if (knowsParents) {
    const mother = observe(locus, prior, person.mother);
    const father = observe(locus, prior, person.father);
    if (mother && father) {
      const fromParents = observe(locus, child(locus, mother, father), person.own);
      if (fromParents) return { dist: fromParents, conflict: false };
    }
  }
  const own = observe(locus, prior, person.own);
  return { dist: own ?? prior, conflict: knowsParents || !own };
}

/** How likely each phenotype is for someone with this genotype distribution. */
export function phenotypes(locus: Locus, genotype: Dist): Dist {
  const dist: Dist = {};
  for (const [g, p] of Object.entries(genotype)) {
    for (const [look, q] of Object.entries(locus.penetrance(g))) dist[look] = (dist[look] ?? 0) + p * q;
  }
  return normalize(dist);
}

/** The baby's chances for each phenotype, from both sides of the family. */
export function predictChild(locus: Locus, mother: Person, father: Person) {
  const m = personGenotype(locus, mother);
  const f = personGenotype(locus, father);
  const genotype = child(locus, m.dist, f.dist);
  return { chances: phenotypes(locus, genotype), genotype, conflict: m.conflict || f.conflict };
}
