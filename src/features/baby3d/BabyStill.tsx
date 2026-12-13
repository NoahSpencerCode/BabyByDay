import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { FruitArt, hasBabyArt } from '@/features/sizes/FruitArt';
import type { Units } from '@/features/sizes/sizes';
import { spacing } from '@/theme';

import { gestationalAge } from './timeline';

/** The week's painted baby, where the 3D view isn't available (native for now, or no WebGL2). */
export function BabyStill({ day, size }: { day: number; size: number }) {
  const { data: pregnancy } = useActivePregnancy();
  const { week } = gestationalAge(day);
  const units = (pregnancy?.units as Units) ?? 'metric';
  if (!hasBabyArt(week)) {
    return (
      <View style={[styles.empty, { width: size, height: size * 0.6 }]}>
        <Icon name="sparkle" size={48} />
        <Text variant="small" tone="soft" align="center">
          Too small to see without a microscope: smaller than a grain of sand.
        </Text>
      </View>
    );
  }
  return <FruitArt week={week} width={size} mode="baby" units={units} label={`A drawing of the baby at ${week} weeks, at true size in a hand`} />;
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
});
