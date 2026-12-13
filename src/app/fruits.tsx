import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { DrawnBox } from '@/components/drawn/DrawnBox';
import { usePressSink } from '@/components/motion/usePressSink';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { useArtMode, type ArtMode } from '@/features/preferences/artMode';
import { ArtModeSwitch } from '@/features/sizes/ArtModeSwitch';
import { artHeight, hasBabyArt, thumbUri } from '@/features/sizes/FruitArt';
import { FIRST_FRUIT_WEEK, LAST_FRUIT_WEEK, babySize, formatLength, measureLabel, type Units } from '@/features/sizes/sizes';
import { haptics } from '@/lib/haptics';
import { layout, radii, spacing, useIsWide, useTheme } from '@/theme';

/** Every week's fruit (or baby) on one page: a gallery to browse, and to review the art. */
export default function Fruits() {
  const { width } = useWindowDimensions();
  const isWide = useIsWide();
  const { data: pregnancy } = useActivePregnancy();
  const units = (pregnancy?.units as Units) ?? 'metric';
  const mode = useArtMode();
  const inner = Math.min(width, layout.maxContentWidth + spacing.xxxl * 2) - (isWide ? spacing.xxxl * 2 : spacing.lg * 2);
  const columns = inner >= 700 ? 4 : inner >= 480 ? 3 : 2;
  const tileWidth = Math.floor((inner - spacing.md * (columns - 1)) / columns);
  const weeks = Array.from({ length: LAST_FRUIT_WEEK - FIRST_FRUIT_WEEK + 1 }, (_, i) => FIRST_FRUIT_WEEK + i);

  return (
    <Screen>
      <Reveal index={0}>
        <PageHeader back title="Every week at a glance" subtitle="Each picture is drawn at true size in an adult hand. Tap a week to open it." />
      </Reveal>
      <Reveal index={1}>
        <ArtModeSwitch />
      </Reveal>
      <View style={[styles.grid, { gap: spacing.md }]}>
        {weeks.map((week, i) => (
          <Reveal key={week} index={Math.min(i, 8) + 1} style={{ width: tileWidth }}>
            <Tile week={week} width={tileWidth} units={units} mode={mode} />
          </Reveal>
        ))}
      </View>
    </Screen>
  );
}

function Tile({ week, width, units, mode }: { week: number; width: number; units: Units; mode: ArtMode }) {
  const { colors } = useTheme();
  const sink = usePressSink();
  const size = babySize(week * 7);
  const uri = thumbUri(week, mode);
  if (!size) return null;
  const imageWidth = width - spacing.sm * 2;
  const showingBaby = mode === 'baby' && hasBabyArt(week);
  const babyLength = `about ${formatLength(size.lengthCm, units)}`;

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        router.navigate({ pathname: '/weeks', params: { week: String(week) } });
      }}
      onPressIn={sink.onPressIn}
      onPressOut={sink.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={showingBaby ? `Week ${week}: the baby is ${babyLength}` : `Week ${week}: about the size of ${size.fruit.name}`}>
      <DrawnBox seed={`tile-${week}`} fill={colors.card} radius={radii.md} shadow press={sink.press} style={styles.tile}>
        <Text variant="label" tone="soft">
          Week {week}
        </Text>
        {uri ? <Image source={{ uri }} style={{ width: imageWidth, height: artHeight(imageWidth) }} resizeMode="contain" /> : null}
        <Text variant="smallStrong" numberOfLines={1}>
          {showingBaby ? babyLength : size.fruit.name}
        </Text>
        <Text variant="caption" tone="soft">
          {showingBaby ? measureLabel(size.measure).toLowerCase() : `about ${formatLength(size.fruit.lengthCm, units)}`}
        </Text>
      </DrawnBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { padding: spacing.sm, gap: spacing.xxs, alignItems: 'center' },
});
