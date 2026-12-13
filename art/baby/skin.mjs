// Skin for the embryo and fetus drawings.
//
// An embryo has no pigment yet: every early drawing uses the same translucent
// rose. From about week 12 the fetus slowly takes on the family's skin tone
// (the one chosen for the hand), staying a little lighter and rosier than an
// adult, as newborns are.

import { mix } from '../kit.mjs';

export const EMBRYO_SKIN = { base: '#FBD5CB', light: '#FFEFE9', shade: '#F0B2A7', line: '#C47D73', blush: '#F4A59C' };

export const BABY_SKIN = {
  light: { base: '#FBD9CC', light: '#FFF0E9', shade: '#EFB6A6', line: '#C4877A', blush: '#F6A99E' },
  medium: { base: '#F3C2A7', light: '#FFE1CE', shade: '#E0A187', line: '#B37458', blush: '#EE9C8A' },
  tan: { base: '#DDA684', light: '#F1C6A6', shade: '#C58864', line: '#92593A', blush: '#D4866E' },
  deep: { base: '#B07A5C', light: '#CB9877', shade: '#925E43', line: '#633726', blush: '#A8644E' },
};

/** Up to this week every drawing is the same rose; after it, the tones start to differ. */
export const TONE_STARTS = 12;

/** The skin palette for a week and tone: embryo rose early on, easing into the tone by week 28. */
export function skinFor(week, tone = 'medium') {
  const target = BABY_SKIN[tone] ?? BABY_SKIN.medium;
  const t = Math.max(0, Math.min(1, (week - TONE_STARTS) / 16));
  return Object.fromEntries(Object.keys(EMBRYO_SKIN).map((key) => [key, mix(EMBRYO_SKIN[key], target[key], t)]));
}
