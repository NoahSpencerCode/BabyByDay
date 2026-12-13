import { Segmented } from '@/components/Segmented';
import { setArtMode, useArtMode, type ArtMode } from '@/features/preferences/artMode';

import { anyBabyArt } from './FruitArt';

const OPTIONS: { value: ArtMode; label: string; icon: 'leaf' | 'baby' }[] = [
  { value: 'fruit', label: 'Fruit', icon: 'leaf' },
  { value: 'baby', label: 'Baby', icon: 'baby' },
];

/** Switches the size pictures between the week's fruit and a drawing of the baby. */
export function ArtModeSwitch() {
  const mode = useArtMode();
  if (!anyBabyArt) return null;
  return <Segmented options={OPTIONS} value={mode} onChange={setArtMode} accessibilityLabel="Show the fruit or the baby" />;
}

/** The caption under a size picture, for the chosen mode. */
export function artCaption(showingBaby: boolean): string {
  return showingBaby
    ? 'An illustration at true size in an adult hand, drawn from embryology references. Every baby grows at their own pace.'
    : 'Drawn at true size in an adult hand. Every baby grows at their own pace.';
}

/** What a screen reader says for a size picture. */
export function artLabel(showingBaby: boolean, week: number, fruitName: string): string {
  return showingBaby
    ? `An illustration of the baby at week ${week}, resting in an adult hand at true size`
    : `${fruitName} resting in an adult hand, drawn at true size`;
}
