import type { IconName } from '@/components/Icon';

/**
 * Every predictor the app offers, how sure it is, and its sources. The confidence meter runs from
 * 4 (real genetics: a well-understood gene) down to 0 (folklore that studies show is a coin flip).
 */

export type PredictorId =
  | 'eyes'
  | 'blood'
  | 'red-hair'
  | 'color-vision'
  | 'bitter-taste'
  | 'milk'
  | 'height'
  | 'birthday'
  | 'left-handed'
  | 'twins'
  | 'birth-size'
  | 'chinese-chart'
  | 'mayan'
  | 'old-tales';

export type Confidence = 0 | 1 | 2 | 3 | 4;

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  4: 'Real genetics',
  3: 'Mostly genetics',
  2: 'Good statistics',
  1: 'A rough guide',
  0: 'Just for fun',
};

export type Reference = { title: string; url: string };

export const REFERENCES: Record<string, Reference> = {
  'sturm-2008': { title: 'Sturm et al. 2008, a HERC2 variant determines blue–brown eye color, Am J Hum Genet', url: 'https://doi.org/10.1016/j.ajhg.2007.11.005' },
  'alfa-rs12913832': { title: 'NCBI dbSNP: rs12913832 allele frequencies (ALFA)', url: 'https://www.ncbi.nlm.nih.gov/snp/rs12913832' },
  'meyer-2020': { title: 'Meyer et al. 2020, brown eyes in rs12913832:GG individuals, PLoS One', url: 'https://doi.org/10.1371/journal.pone.0239131' },
  'morgan-2018': { title: 'Morgan et al. 2018, genome-wide study of hair color in UK Biobank, Nat Commun', url: 'https://doi.org/10.1038/s41467-018-07691-z' },
  'zorina-2019': { title: 'Zorina-Lichtenwalter et al. 2019, MC1R as the main predictor of red hair, Hum Mol Genet', url: 'https://doi.org/10.1093/hmg/ddz018' },
  'stanford-blood': { title: 'Stanford Blood Center: blood types', url: 'https://stanfordbloodcenter.org/donate-blood/blood-donation-facts/blood-types/' },
  'chun-2019': { title: 'Chun et al. 2019, cis-AB, the blood group of many faces, Ann Lab Med', url: 'https://doi.org/10.3343/alm.2019.39.2.115' },
  'medlineplus-cvd': { title: 'MedlinePlus Genetics: color vision deficiency', url: 'https://medlineplus.gov/genetics/condition/color-vision-deficiency/' },
  'nei-cvd': { title: 'National Eye Institute: color blindness', url: 'https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness' },
  'medlineplus-lactose': { title: 'MedlinePlus Genetics: lactose intolerance', url: 'https://medlineplus.gov/genetics/condition/lactose-intolerance/' },
  'guo-2001': { title: 'Guo & Reed 2001, the genetics of phenylthiocarbamide perception, Ann Hum Biol', url: 'https://doi.org/10.1080/03014460151056310' },
  'kim-2003': { title: 'Kim et al. 2003, positional cloning of the PTC taste gene, Science', url: 'https://doi.org/10.1126/science.1080190' },
  'msd-height': { title: 'MSD Manual: height potential calculator (Tanner method)', url: 'https://www.msdmanuals.com/medical-calculators/heightpotential.htm' },
  'tanner-1970': { title: 'Tanner et al. 1970, standards for children’s height allowing for parents’ heights, Arch Dis Child', url: 'https://pubmed.ncbi.nlm.nih.gov/5491878/' },
  'khambalia-2013': { title: 'Khambalia et al. 2013, predicting date of birth, Int J Gynaecol Obstet', url: 'https://doi.org/10.1016/j.ijgo.2013.05.007' },
  'jukic-2013': { title: 'Jukic et al. 2013, length of human pregnancy and its natural variation, Hum Reprod', url: 'https://doi.org/10.1093/humrep/det297' },
  'martin-2018': { title: 'Martin et al. 2018, timing of births by onset of labour in England, PLoS One', url: 'https://doi.org/10.1371/journal.pone.0198183' },
  'corballis-2009': { title: 'Corballis 2009, the evolution and genetics of cerebral asymmetry (McManus & Bryden’s family data), Phil Trans R Soc B', url: 'https://doi.org/10.1098/rstb.2008.0232' },
  'papadatou-2020': { title: 'Papadatou-Pastou et al. 2020, human handedness: a meta-analysis, Psychol Bull', url: 'https://doi.org/10.1037/bul0000229' },
  'nchs-twins': { title: 'NCHS 2026, a decade of decline in twin childbearing in the United States', url: 'https://www.cdc.gov/nchs/data/hestat/hestat117.htm' },
  'hoekstra-2008': { title: 'Hoekstra et al. 2008, dizygotic twinning, Hum Reprod Update', url: 'https://doi.org/10.1093/humupd/dmm036' },
  'who-weight': { title: 'WHO Child Growth Standards: weight-for-age', url: 'https://www.who.int/tools/child-growth-standards/standards/weight-for-age' },
  'who-length': { title: 'WHO Child Growth Standards: length/height-for-age', url: 'https://www.who.int/tools/child-growth-standards/standards/length-height-for-age' },
  'villamor-2010': { title: 'Villamor et al. 2010, accuracy of the Chinese lunar calendar method, Paediatr Perinat Epidemiol', url: 'https://doi.org/10.1111/j.1365-3016.2010.01129.x' },
  'mckenna-2006': { title: 'McKenna et al. 2006, fetal heart rate and sex in the first trimester, Fetal Diagn Ther', url: 'https://doi.org/10.1159/000089065' },
  'perry-1999': { title: 'Perry et al. 1999, are women carrying “basketballs” really having boys?, Birth', url: 'https://doi.org/10.1046/j.1523-536x.1999.00172.x' },
  'kloub-2024': { title: 'Kloub & Banihani 2024, pregnancy cravings and their associations, BMJ Open', url: 'https://doi.org/10.1136/bmjopen-2023-078082' },
  'costigan-2006': { title: 'Costigan et al. 2006, pregnancy folklore revisited: heartburn and hair, Birth', url: 'https://doi.org/10.1111/j.1523-536x.2006.00128.x' },
};

export type Predictor = {
  id: PredictorId;
  title: string;
  icon: IconName;
  confidence: Confidence;
  /** One line under the title in the list. */
  blurb: string;
  /** How it works, in plain words. */
  how: string;
  /** What it can't tell you. */
  caveat: string;
  sources: string[];
};

export const PREDICTORS: Predictor[] = [
  {
    id: 'eyes',
    title: 'Eye color',
    icon: 'sparkle',
    confidence: 3,
    blurb: 'Brown, green or blue, from both sides of the family.',
    how: 'One gene, HERC2, is the main switch between brown and blue eyes. From each parent’s eye color (and their parents’, if you know them) we work out which versions they probably carry, then combine them the way genes pass on.',
    caveat: 'Common gene variants explain only part of eye color, and babies’ eyes can keep changing for a year or more. The numbers come from people of European descent.',
    sources: ['sturm-2008', 'alfa-rs12913832', 'meyer-2020'],
  },
  {
    id: 'blood',
    title: 'Blood type',
    icon: 'drop',
    confidence: 4,
    blurb: 'A, B, AB or O, and Rh positive or negative.',
    how: 'Blood type follows simple rules: A and B are both dominant, O is recessive, and Rh positive is dominant. We combine each parent’s likely gene pairs.',
    caveat: 'Rare variants (like cis-AB and the Bombay type) can break the usual rules, so we never say a type is impossible. Your midwife or doctor checks your own blood type in pregnancy.',
    sources: ['stanford-blood', 'chun-2019'],
  },
  {
    id: 'red-hair',
    title: 'Red hair',
    icon: 'leaf',
    confidence: 3,
    blurb: 'The chance of a little redhead.',
    how: 'About 9 in 10 people with red hair have two red-hair versions of the MC1R gene, one from each parent. Red hair in either family raises the odds that a parent quietly carries one.',
    caveat: 'Other genes tune the exact shade, and a few redheads have only one copy.',
    sources: ['morgan-2018', 'zorina-2019'],
  },
  {
    id: 'color-vision',
    title: 'Color vision',
    icon: 'sparkle',
    confidence: 4,
    blurb: 'Red–green color blindness, for a son or a daughter.',
    how: 'The gene is on the X chromosome. Sons get their only X from their mother, so a mother who carries it passes it to about half her sons. Daughters need it from both parents.',
    caveat: 'This covers the common red–green type, which affects about 1 in 12 men and 1 in 200 women of Northern European descent.',
    sources: ['medlineplus-cvd', 'nei-cvd'],
  },
  {
    id: 'bitter-taste',
    title: 'Bitter taste',
    icon: 'leaf',
    confidence: 3,
    blurb: 'Will broccoli taste extra bitter?',
    how: 'One gene, TAS2R38, decides whether some bitter tastes come through strongly. Tasting is mostly dominant: one taster copy is usually enough.',
    caveat: 'Taste also depends on other genes and habits, and how bitter foods seem changes with age.',
    sources: ['guo-2001', 'kim-2003'],
  },
  {
    id: 'milk',
    title: 'Milk as a grown-up',
    icon: 'drop',
    confidence: 3,
    blurb: 'Lactose tolerance later in life.',
    how: 'Every healthy baby digests milk. Whether that lasts into adulthood is mostly one gene switch, and one copy of the “keeps going” version is enough.',
    caveat: 'How common it is varies a lot by ancestry, and lactose intolerance can also have other causes.',
    sources: ['medlineplus-lactose'],
  },
  {
    id: 'height',
    title: 'Grown-up height',
    icon: 'ruler',
    confidence: 2,
    blurb: 'A guess at adult height from both parents.',
    how: 'Doctors use the “mid-parental height”: the average of both parents’ heights, plus 6.5 cm (2.5 in) for a boy or minus 6.5 cm for a girl. About 95% of children end up within 8.5 cm (3.3 in) of it.',
    caveat: 'Height depends on hundreds of genes, food, health and sleep. It’s a range, not a promise.',
    sources: ['msd-height', 'tanner-1970'],
  },
  {
    id: 'birthday',
    title: 'Birthday odds',
    icon: 'today',
    confidence: 2,
    blurb: 'The chance of each day, and the next 72 hours.',
    how: 'Based on large studies of when labor starts on its own: only about 1 in 20 babies arrive on their due date, and about two thirds within a week of it. Each day’s odds update as the days pass.',
    caveat: 'A planned induction or cesarean changes everything, and twins usually come earlier. Ask your midwife or doctor about your own plan.',
    sources: ['khambalia-2013', 'jukic-2013', 'martin-2018'],
  },
  {
    id: 'left-handed',
    title: 'Left- or right-handed',
    icon: 'person',
    confidence: 2,
    blurb: 'Handedness runs in families, a little.',
    how: 'Family studies found that about 9.5% of children of two right-handed parents are left-handed, 19.5% with one left-handed parent, and 26% with two.',
    caveat: 'It isn’t one gene: most children of left-handed parents are right-handed.',
    sources: ['corballis-2009', 'papadatou-2020'],
  },
  {
    id: 'twins',
    title: 'Twins',
    icon: 'heart',
    confidence: 1,
    blurb: 'Before the first scan: the odds of two.',
    how: 'In the US about 30 in 1,000 births are twins, a bit more for older mothers. Fraternal twins run in the mother’s family; identical twins happen at a steady 4 in 1,000 everywhere.',
    caveat: 'Your first scan shows how many babies there are. Fertility treatment changes the odds a lot; your clinic can tell you.',
    sources: ['nchs-twins', 'hoekstra-2008'],
  },
  {
    id: 'birth-size',
    title: 'Size at birth',
    icon: 'weight',
    confidence: 2,
    blurb: 'Typical weight and length for a newborn.',
    how: 'The World Health Organization’s growth standards show the middle weight and length for healthy newborn boys and girls, and the range most babies fall in.',
    caveat: 'Healthy babies come in many sizes; your midwife or doctor checks growth during pregnancy.',
    sources: ['who-weight', 'who-length'],
  },
  {
    id: 'chinese-chart',
    title: 'Chinese gender chart',
    icon: 'moon',
    confidence: 0,
    blurb: 'A famous chart, tested on 2.8 million births.',
    how: 'The chart crosses the mother’s lunar age with the lunar month of conception. When Swedish researchers tested it on 2.8 million births, it did no better than a coin flip.',
    caveat: 'Just for fun: versions of the chart differ, and none of them work.',
    sources: ['villamor-2010'],
  },
  {
    id: 'mayan',
    title: 'Mayan method',
    icon: 'sparkle',
    confidence: 0,
    blurb: 'Odd and even numbers decide.',
    how: 'Add the mother’s age at conception and the month of conception: an even number says girl, odd says boy.',
    caveat: 'Just for fun: it’s not really Mayan, and it’s right about half the time.',
    sources: [],
  },
  {
    id: 'old-tales',
    title: 'Old wives’ tales',
    icon: 'info',
    confidence: 0,
    blurb: 'Heart rate, bump shape, cravings… tested.',
    how: 'Scientists have put some favorite tales to the test. Here’s what they found.',
    caveat: 'Only an ultrasound, a blood test or the birth itself can tell the sex.',
    sources: ['mckenna-2006', 'perry-1999', 'kloub-2024', 'costigan-2006'],
  },
];

export const predictorById = (id: string) => PREDICTORS.find((p) => p.id === id);
