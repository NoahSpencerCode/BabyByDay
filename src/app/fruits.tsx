import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { DrawnBox } from '@/components/drawn/DrawnBox';
import { usePressSink } from '@/components/motion/usePressSink';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { artHeight, thumbUri } from '@/features/sizes/FruitArt';
import { FIRST_FRUIT_WEEK, LAST_FRUIT_WEEK, babySize, formatLength, type Units } from '@/features/sizes/sizes';
import { haptics } from '@/lib/haptics';
import { layout, radii, spacing, useIsWide, useTheme } from '@/theme';

/** Every week's fruit on one page: a gallery to browse, and to review the art. */
export default function Fruits() {
  const { width } = useWindowDimensions();
  const isWide = useIsWide();
  const { data: pregnancy } = useActivePregnancy();
  const units = (pregnancy?.units as Units) ?? 'metric';
  const inner = Math.min(width, layout.maxContentWidth + spacing.xxxl * 2) - (isWide ? spacing.xxxl * 2 : spacing.lg * 2);
  const columns = inner >= 700 ? 4 : inner >= 480 ? 3 : 2;
  const tileWidth = Math.floor((inner - spacing.md * (columns - 1)) / columns);
  const weeks = Array.from({ length: LAST_FRUIT_WEEK - FIRST_FRUIT_WEEK + 1 }, (_, i) => FIRST_FRUIT_WEEK + i);

  return (
    <Screen>
      <Reveal index={0}>
        <PageHeader back title="A fruit for every week" subtitle="Each one is drawn at true size on adult hands. Tap a week to open it." />
      </Reveal>
      <View style={[styles.grid, { gap: spacing.md }]}>
        {weeks.map((week, i) => (
          <Reveal key={week} index={Math.min(i, 8) + 1} style={{ width: tileWidth }}>
            <Tile week={week} width={tileWidth} units={units} />
          </Reveal>
        ))}
      </View>
    </Screen>
  );
}

function Tile({ week, width, units }: { week: number; width: number; units: Units }) {
  const { colors } = useTheme();
  const sink = usePressSink();
  const size = babySize(week * 7);
  const uri = thumbUri(week);
  if (!size) return null;
  const imageWidth = width - spacing.sm * 2;

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        router.navigate({ pathname: '/weeks', params: { week: String(week) } });
      }}
      onPressIn={sink.onPressIn}
      onPressOut={sink.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`Week ${week}: about the size of ${size.fruit.name}`}>
      <DrawnBox seed={`tile-${week}`} fill={colors.card} radius={radii.md} shadow press={sink.press} style={styles.tile}>
        <Text variant="label" tone="soft">
          Week {week}
        </Text>
        {uri ? <Image source={{ uri }} style={{ width: imageWidth, height: artHeight(imageWidth) }} resizeMode="contain" /> : null}
        <Text variant="smallStrong" numberOfLines={1}>
          {size.fruit.name}
        </Text>
        <Text variant="caption" tone="soft">
          about {formatLength(size.fruit.lengthCm, units)}
        </Text>
      </DrawnBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { padding: spacing.sm, gap: spacing.xxs, alignItems: 'center' },
});
