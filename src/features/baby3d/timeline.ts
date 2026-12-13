import type { HandTone } from '@/features/preferences/handTone';

import { clamp, curve, lerp } from './math';

/**
 * Words for the 3D baby: what's happening on each day, the milestones on the slider, the
 * heartbeat speed and the skin colors. Day 1 is the day of conception (2 weeks 0 days of
 * pregnancy); day 267 is the due date (40 weeks 0 days).
 */

export const FIRST_DAY = 1;
export const DUE_DAY = 267;
/** 42 weeks 0 days of pregnancy. */
export const LAST_DAY = 281;

/** Gestational week and day (counted from the last period) for a day after conception. */
export function gestationalAge(day: number) {
  const days = day + 13;
  return { week: Math.floor(days / 7), dayOfWeek: days % 7 };
}

type Note = { from: number; title: string; text: string };

/** The embryo, day by day (Carnegie stages; UNSW Embryology, after O'Rahilly & Müller). */
const EMBRYO: Note[] = [
  { from: 1, title: 'One cell', text: 'Egg and sperm have joined into a single cell, the zygote, with a full set of 46 chromosomes. It’s about a tenth of a millimeter across, inside a clear, protective coat.' },
  { from: 2, title: 'Two cells', text: 'The cell has split in two. The cells keep dividing as they travel down the fallopian tube, without getting any bigger overall.' },
  { from: 3, title: 'Four cells', text: 'Four cells now, each a copy of the first. At this stage any one of them could still become any part of the body.' },
  { from: 4, title: 'Eight cells', text: 'Eight cells, still inside the clear coat. Soon they’ll start to press together into a tight ball.' },
  { from: 5, title: 'A mulberry of cells', text: 'A compact ball of about 16 cells, called a morula (Latin for “mulberry”), arriving in the uterus.' },
  { from: 6, title: 'A hollow ball', text: 'A blastocyst: a hollow ball with fluid inside. The small clump of cells on one side will become the baby; the outer wall will help form the placenta. It’s starting to hatch from its coat.' },
  { from: 7, title: 'Attaching', text: 'The blastocyst has hatched and is attaching to the lining of the uterus, the start of implantation.' },
  { from: 8, title: 'Burrowing in', text: 'It’s sinking into the lining. Inside, the clump of cells has become a flat disc of two layers, with the beginnings of the amniotic sac above it.' },
  { from: 11, title: 'Tucked in', text: 'Implantation is nearly complete: the embryo is buried in the lining, and the surface closes over it. Pockets in the outer layer begin to fill with the mother’s blood.' },
  { from: 13, title: 'A tiny disc', text: 'The embryo is a two-layered disc between two little sacs: the amniotic sac above and the yolk sac below.' },
  { from: 15, title: 'Three layers', text: 'A groove, the primitive streak, appears along the disc. Cells move through it to make a third layer: the three layers will build every organ.' },
  { from: 18, title: 'The neural plate', text: 'The disc is longer, shaped like a slipper. A thickened strip down its middle, the neural plate, will become the brain and spinal cord.' },
  { from: 20, title: 'Neural folds', text: 'The neural plate is folding up along a groove, and the first pairs of somites, the blocks that become the backbone and muscles, appear beside it.' },
  { from: 22, title: 'A first heartbeat', text: 'The heart, still a simple tube, starts to beat around now, the first organ to work. The neural folds are zipping together into a tube.' },
  { from: 24, title: 'Curling up', text: 'The embryo is curling into a C. Ridges called pharyngeal arches appear on the neck; they’ll become the jaw, ears and throat.' },
  { from: 26, title: 'Arm buds', text: 'Small arm buds appear on the sides. The neural tube has closed at the head end, and the heart bulge is prominent.' },
  { from: 28, title: 'Leg buds', text: 'Leg buds join the arm buds, about 30 pairs of somites line the back, and the tail curls round toward the head.' },
  { from: 32, title: 'Lenses and hand plates', text: 'The eyes are forming lenses, small pits mark the future nose, and the arm buds are flattening into hand plates.' },
  { from: 37, title: 'Dark eyes', text: 'The eyes have turned dark as the retina makes pigment. The liver makes a big bulge below the heart.' },
  { from: 42, title: 'Finger rays', text: 'Ridges for the fingers show in the hand plates, and small bumps around a groove on the neck are starting to form the outer ear.' },
  { from: 45, title: 'Elbows and toes', text: 'Elbows have appeared, toe rays show in the foot plates, and the first folds of the eyelids form.' },
  { from: 50, title: 'Fingers and knees', text: 'The fingers are notched and starting to separate, the knees show, and the head is lifting from the chest.' },
  { from: 53, title: 'Free fingers', text: 'The fingers are free, the hands and feet come together in front of the body, and the tail is almost gone.' },
  { from: 56, title: 'End of the embryo stage', text: 'All the main body parts are in place. The head is rounder, the eyelids are closing, and the tail has gone. From here on, it’s called a fetus.' },
];

/** The fetus, week by week (content/development/appearance.json, `changedSinceLastWeek`). */
const FETAL: Record<number, string> = {
  10: 'Fingers and toes have separated, knees and a neck have appeared, the head has rounded and lifted, the eyelids are closing and the tail stub has gone.',
  11: 'The eyelids have sealed shut, the gut is sliding back from the cord into the belly, and the body has begun to grow faster than the head.',
  12: 'The gut is back inside the belly, so the base of the cord is slim, and nails have begun to form.',
  13: 'The face has filled in with a formed nose and lips.',
  14: 'The arms have reached their final proportion to the body, and the body keeps lengthening faster than the head.',
  15: 'The head sits more upright, and the ears have started their climb from the neck to the side of the head.',
  16: 'The first fat appears in the cheeks, toenails begin, and fine hair (lanugo) starts on the head.',
  17: 'The first body fat begins to form, and lanugo spreads beyond the head.',
  18: 'The ears have reached the side of the head, and the first fat starts to form in the arms and legs.',
  19: 'Mostly growth: the body is longer and a little sturdier.',
  20: 'Vernix, the creamy protective coating, begins to cover the skin.',
  21: 'Mostly growth; the vernix coat thickens.',
  22: 'Lanugo now covers the whole body, and eyebrows and eyelashes appear.',
  23: 'The skin starts to look wrinkled, because there is still very little fat under it.',
  24: 'Mostly growth; the face now has close to its newborn look.',
  25: 'Mostly growth; a little fat is being stored.',
  26: 'Eyebrows and eyelashes are fully formed, and the eyelids begin to come apart.',
  27: 'The eyes can open and close again after about sixteen weeks sealed shut.',
  28: 'Fat under the skin starts to smooth the wrinkles, and scalp hair begins to grow.',
  29: 'Mostly growth, with a little more fat under the skin.',
  30: 'Mostly growth; the skin is smoother and paler as fat builds up.',
  31: 'Fat gain speeds up, so the cheeks and limbs begin to round out.',
  32: 'The skin turns from red to pink, and the body looks chubby rather than lean.',
  33: 'Mostly growth and more fat under the skin.',
  34: 'The fingernails reach the ends of the fingers.',
  35: 'Mostly growth; the wrinkles have largely gone.',
  36: 'Mostly growth; the body is close to newborn proportions.',
  37: 'Mostly weight gain; length increases only slowly from here.',
  38: 'The toenails reach the toe tips, and most of the lanugo has been shed.',
  39: 'Mostly weight gain; little change in appearance.',
  40: 'Mostly weight gain; the proportions are those of a newborn.',
  41: 'Almost no visible change: a slight gain in length and weight.',
  42: 'Almost no visible change: a slight gain in length and weight.',
};

export type Milestone = { day: number; label: string };

export const MILESTONES: Milestone[] = [
  { day: 1, label: 'Conception' },
  { day: 5, label: 'Morula' },
  { day: 6, label: 'Blastocyst' },
  { day: 7, label: 'Implantation' },
  { day: 15, label: 'Three layers' },
  { day: 22, label: 'First heartbeat' },
  { day: 26, label: 'Arm buds' },
  { day: 28, label: 'Leg buds' },
  { day: 37, label: 'Dark eyes' },
  { day: 42, label: 'Finger rays' },
  { day: 53, label: 'Free fingers' },
  { day: 57, label: 'Now a fetus' },
  { day: 71, label: 'Gut moves in' },
  { day: 127, label: 'Vernix' },
  { day: 176, label: 'Eyes can open' },
  { day: DUE_DAY, label: 'Due date' },
];

export const BABY3D_SOURCES = [
  { title: 'UNSW Embryology: Carnegie stages of the human embryo', url: 'https://embryology.med.unsw.edu.au/embryology/index.php/Embryonic_Development' },
  { title: 'UNSW Embryology: fetal development', url: 'https://embryology.med.unsw.edu.au/embryology/index.php/Fetal_Development' },
  { title: 'NHS: week-by-week guide to pregnancy', url: 'https://www.nhs.uk/best-start-in-life/pregnancy/week-by-week-guide-to-pregnancy/' },
];

export function describeDay(day: number): { title: string; text: string } {
  const { week } = gestationalAge(day);
  if (day <= 63) {
    const note = [...EMBRYO].reverse().find((n) => day >= n.from) ?? EMBRYO[0];
    return { title: note.title, text: note.text };
  }
  const text = FETAL[Math.min(42, Math.max(10, week))];
  return { title: `Week ${week} of pregnancy`, text };
}

/** Heart rate in beats a minute (from about day 22), for the beating heart. */
export function heartRate(day: number): number {
  return curve([[22, 80], [30, 110], [42, 150], [56, 170], [84, 155], [266, 140]], day);
}

type Ramp = [string, string, string, string];

const EMBRYO_RAMP: Ramp = ['#FBE3D3', '#F6C9B1', '#E7A79A', '#C97F86'];
const EARLY_FETUS: Ramp = ['#F7CFC0', '#F2B8A8', '#D98E8E', '#B86E7A'];
const LATE_FETUS: Ramp = ['#FCE5D4', '#F5C4A8', '#E0A08E', '#B9767A'];
const TONES: Record<HandTone, Ramp> = {
  light: ['#FDEBDF', '#F9D3C0', '#EAB3A3', '#C98C8A'],
  medium: LATE_FETUS,
  tan: ['#F0C9A8', '#DDA27C', '#C27F5E', '#94584A'],
  deep: ['#C99573', '#A06A4C', '#7C4B36', '#57321F'],
};

function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(lerp((pa >> shift) & 255, (pb >> shift) & 255, t));
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

const mixRamp = (a: Ramp, b: Ramp, t: number) => a.map((c, i) => mixHex(c, b[i], t)) as Ramp;

/**
 * Skin colors: translucent peach for the embryo, rosier for the early fetus, then warmer, with the
 * chosen skin tone showing more and more from week 13 (as in the size pictures).
 */
export function skinRamp(day: number, tone: HandTone): Ramp {
  let ramp = mixRamp(EMBRYO_RAMP, EARLY_FETUS, clamp((day - 56) / 60));
  ramp = mixRamp(ramp, LATE_FETUS, clamp((day - 140) / 100));
  const { week } = gestationalAge(day);
  const strength = clamp((week - 12) / 16);
  return mixRamp(ramp, TONES[tone], strength);
}
