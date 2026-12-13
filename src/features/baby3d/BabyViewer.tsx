import { BabyStill } from './BabyStill';

/** Native: the 3D view ships with the native apps' own renderer later; until then, the week's drawing. */
export function BabyViewer({ day, size }: { day: number; size: number }) {
  return <BabyStill day={day} size={size} />;
}
