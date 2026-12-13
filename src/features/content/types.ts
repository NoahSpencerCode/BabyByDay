/**
 * The shape of BabyByDay's health content: `content/weeks/week-NN.json` (one per week, 1–42) and
 * `content/care/<id>.json` (the Care guides). Every claim names the sources that back it; the
 * sources live in the same file, so each file can be checked on its own
 * (`src/features/content/__tests__/content.test.ts`).
 */

/** Who may be cited, and the web addresses each publisher's pages live on. */
export const PUBLISHER_DOMAINS = {
  NHS: ['nhs.uk'],
  NICE: ['nice.org.uk'],
  RCOG: ['rcog.org.uk'],
  UKHSA: ['gov.uk'],
  CDC: ['cdc.gov'],
  FDA: ['fda.gov'],
  NIH: ['nih.gov', 'medlineplus.gov'],
  ACOG: ['acog.org'],
  WHO: ['who.int'],
  'Mayo Clinic': ['mayoclinic.org'],
  /** Peer-reviewed papers, linked through their DOI or PubMed record. */
  Journal: ['doi.org', 'pubmed.ncbi.nlm.nih.gov', 'pmc.ncbi.nlm.nih.gov', 'ncbi.nlm.nih.gov'],
  /** Support organizations: only in the loss-support guide, and never for medical claims. */
  Charity: [] as string[],
} as const;

export type Publisher = keyof typeof PUBLISHER_DOMAINS;

export type Source = {
  publisher: Publisher;
  /** The page's own title, as published. */
  title: string;
  url: string;
};

/** One to three short sentences, and the keys (in the same file's `sources`) that back them. */
export type Claim = {
  text: string;
  cite: string[];
};

export type WeekContent = {
  /** Gestational week: N weeks 0 days to N weeks 6 days, counted from the last period. */
  week: number;
  title: string;
  /** Shown on Today. */
  highlight: Claim;
  baby: Claim[];
  body: Claim[];
  symptoms: { name: string; helps: Claim }[];
  food: Claim[];
  /** Routine appointments, tests, scans and vaccines that usually start this week, by region. */
  appointments: { us: Claim[]; uk: Claim[] };
  /** Practical to-dos, which follow from the cited content above. */
  todo: string[];
  myth: { myth: string; fact: Claim };
  /** YYYY-MM-DD. */
  reviewed: string;
  sources: Record<string, Source>;
};

export const GUIDE_IDS = [
  'warning-signs',
  'appointments',
  'foods',
  'weight-gain',
  'symptoms',
  'trimesters',
  'exercise',
  'loss-support',
] as const;

export type GuideId = (typeof GUIDE_IDS)[number];

/** Guides whose advice differs between the US and the UK: they need sections for both. */
export const REGIONAL_GUIDES: readonly GuideId[] = ['warning-signs', 'appointments', 'foods', 'weight-gain'];

export type GuideItem = {
  /** A short name: a symptom, a food, a warning sign, an appointment window. */
  title?: string;
  text: string;
  cite: string[];
  /** When to call your midwife or doctor about it (symptoms). */
  call?: Claim;
};

export type GuideSection = {
  heading: string;
  /** Shown only for that region's guidance (people outside the US and UK see both, labeled). */
  region?: 'us' | 'uk';
  /** urgent: call now. caution: limit or take care. good: enjoy or do. info: everything else. */
  tone?: 'urgent' | 'caution' | 'good' | 'info';
  intro?: Claim;
  items: GuideItem[];
};

export type Guide = {
  id: GuideId;
  title: string;
  summary: string;
  /** YYYY-MM-DD. */
  reviewed: string;
  sections: GuideSection[];
  sources: Record<string, Source>;
};
