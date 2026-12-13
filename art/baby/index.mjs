// The embryo and fetus drawings, one for each week from 3 to 42, at true size.
//
// Each stage module covers some weeks and exports:
//   WEEKS            the gestational weeks it draws
//   box(week)        the drawing's true size, { w, h } in mm
//   draw(art, o)     draws it centred on (o.cx, o.cy): lying on its back in
//                    profile, head toward +x (the fingers), face up.
//                    o.week is the week; o.tone is the skin tone (light,
//                    medium, tan or deep) from TONED_FROM onward.

import * as embryo from './embryo.mjs';
import * as fetus from './fetus.mjs';
import { TONE_STARTS } from './skin.mjs';

const STAGES = [embryo, fetus];
const stageFor = (week) => STAGES.find((stage) => stage.WEEKS.includes(week));

/** From this week the drawing has a skin tone; before it, one drawing serves everyone. */
export const TONED_FROM = TONE_STARTS + 1;

export const hasBaby = (week) => Boolean(stageFor(week));
export const babyBox = (week) => stageFor(week).box(week);
export const drawBaby = (art, options) => stageFor(options.week).draw(art, options);
