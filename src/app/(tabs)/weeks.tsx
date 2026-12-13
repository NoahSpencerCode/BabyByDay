import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ComingSoon } from '@/components/ComingSoon';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { pregnancyClock } from '@/features/pregnancy/dating';
import { useArtMode } from '@/features/preferences/artMode';
import { ArtModeSwitch, artCaption, artLabel } from '@/features/sizes/ArtModeSwitch';
import { FruitArt, hasBabyArt } from '@/features/sizes/FruitArt';
import { FIRST_FRUIT_WEEK, LAST_FRUIT_WEEK, babySize, formatLength, formatWeight, measureLabel, withArticle, type Units } from '@/features/sizes/sizes';
import { useToday } from '@/lib/useToday';
import { layout, spacing, stepEnter, useIsWide, useTheme } from '@/theme';

const WEEKS = Array.from({ length: 42 }, (_, i) => i + 1);

export default function Weeks() {
  const today = useToday();
  const params = useLocalSearchParams<{ week?: string }>();
  const { data: pregnancy } = useActivePregnancy();
  const clock = pregnancy ? pregnancyClock(pregnancy.due_date, today) : null;
  const currentWeek = clock ? Math.min(42, Math.max(1, clock.week)) : 12;
  const requested = Number(params.week);
  const [week, setWeek] = useState(Number.isInteger(requested) && requested >= 1 && requested <= 42 ? requested : currentWeek);
  const [direction, setDirection] = useState<1 | -1>(1);
  const units = (pregnancy?.units as Units) ?? 'metric';
  const name = pregnancy?.nickname?.trim() || 'Baby';

  const go = (next: number) => {
    const clamped = Math.min(42, Math.max(1, next));
    if (clamped === week) return;
    setDirection(clamped > week ? 1 : -1);
    setWeek(clamped);
  };

  // Arriving from the gallery with ?week=N.
  const [lastRequested, setLastRequested] = useState(params.week);
  if (params.week !== lastRequested) {
    setLastRequested(params.week);
    if (Number.isInteger(requested) && requested >= 1 && requested <= 42) {
      setDirection(requested > week ? 1 : -1);
      setWeek(requested);
    }
  }

  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-14, 14])
    .onEnd((event) => {
      if (event.translationX < -50) runOnJS(go)(week + 1);
      else if (event.translationX > 50) runOnJS(go)(week - 1);
    });

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Week by week" subtitle="Swipe through every week, from the first cells to birth." />
      </Reveal>
      <Reveal index={1}>
        <WeekStrip week={week} currentWeek={clock ? currentWeek : null} onPick={go} />
      </Reveal>
      {/* On the web, the swipe would otherwise claim every touch on the card (touch-action: none),
          and a phone could no longer scroll the page; vertical drags stay with the browser. */}
      <GestureDetector gesture={swipe} touchAction="pan-y">
        <Animated.View key={week} entering={stepEnter(direction)}>
          <WeekCard
            week={week}
            isCurrent={week === currentWeek && Boolean(clock)}
            // The current week shows today's sizes (as Today does); other weeks show mid-week.
            day={clock && week === currentWeek ? clock.gestationalDays : week * 7 + 3}
            units={units}
            name={name}
            onPrev={() => go(week - 1)}
            onNext={() => go(week + 1)}
          />
        </Animated.View>
      </GestureDetector>
      <Reveal index={3}>
        <Button
          title="See every week at a glance"
          variant="secondary"
          icon={<Icon name="sparkle" size={22} wash={false} />}
          onPress={() => router.push('/fruits')}
          style={styles.center}
        />
      </Reveal>
      <Reveal index={4}>
        <ComingSoon
          icon="weeks"
          title="More for every week"
          points={[
            'How your baby is growing, and what your body is doing',
            'Common symptoms and what helps',
            'Foods to enjoy and foods to avoid, for the US or the UK',
            'Appointments, tests and a myth-buster each week',
          ]}
        />
      </Reveal>
    </Screen>
  );
}

/** Week chips 1–42; the chosen week stays scrolled into view. */
function WeekStrip({ week, currentWeek, onPick }: { week: number; currentWeek: number | null; onPick: (week: number) => void }) {
  const scroller = useRef<ScrollViewInstance>(null);
  const positions = useRef<Record<number, number>>({});
  const { width } = useWindowDimensions();

  useEffect(() => {
    const x = positions.current[week];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - width / 3), animated: true });
  }, [week, width]);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      accessibilityLabel="Choose a week">
      {WEEKS.map((w) => (
        <View
          key={w}
          onLayout={(event) => {
            positions.current[w] = event.nativeEvent.layout.x;
            if (w === week) scroller.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - width / 3), animated: false });
          }}>
          <Chip label={w === currentWeek ? `${w} · now` : String(w)} selected={w === week} onPress={() => onPick(w)} />
        </View>
      ))}
    </ScrollView>
  );
}

function WeekCard({
  week,
  isCurrent,
  day,
  units,
  name,
  onPrev,
  onNext,
}: {
  week: number;
  isCurrent: boolean;
  day: number;
  units: Units;
  name: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const isWide = useIsWide();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const mode = useArtMode();
  const size = babySize(day);
  const showingBaby = Boolean(size) && mode === 'baby' && hasBabyArt(size!.week);
  const artWidth = Math.min(340, (isWide ? Math.min(width - layout.sidebarWidth, layout.maxContentWidth) : width) - spacing.lg * 2 - spacing.lg * 2);

  return (
    <Card seed={`week-${week}`} tone="card">
      <View style={styles.cardHead}>
        <IconButton icon="back" accessibilityLabel="Previous week" size={40} disabled={week <= 1} onPress={onPrev} />
        <View style={styles.flex}>
          <Text variant="label" tone="soft" align="center">
            {isCurrent ? 'This week' : week < FIRST_FRUIT_WEEK ? 'Before conception' : `Trimester ${week < 14 ? 1 : week < 28 ? 2 : 3}`}
          </Text>
          <Text variant="title" align="center" accessibilityRole="header">
            Week {week}
          </Text>
        </View>
        <IconButton icon="forward" accessibilityLabel="Next week" size={40} disabled={week >= 42} onPress={onNext} />
      </View>

      {size ? (
        <>
          <Text variant="body" align="center">
            {isCurrent ? `${name} is` : 'Baby is'} about the size of
          </Text>
          <Text variant="heading" align="center">
            {withArticle(size.fruit)}
          </Text>
          <ArtModeSwitch />
          <View style={styles.art}>
            <FruitArt week={size.week} width={artWidth} mode={mode} units={units} label={artLabel(showingBaby, size.week, size.fruit.name)} />
          </View>
          <View style={styles.facts}>
            <Fact icon="ruler" label={measureLabel(size.measure)} value={formatLength(size.lengthCm, units)} />
            {size.weightG ? <Fact icon="weight" label="Weight" value={formatWeight(size.weightG, units)} /> : null}
          </View>
          {size.fruit.why ? (
            <Text variant="small" tone="soft" align="center">
              {size.fruit.why}
            </Text>
          ) : null}
          <Text variant="caption" tone="faint" align="center">
            {artCaption(showingBaby)}
          </Text>
          {week > LAST_FRUIT_WEEK ? (
            <Text variant="small" tone="soft" align="center">
              Past 40 weeks, babies keep growing a little each day.
            </Text>
          ) : null}
        </>
      ) : (
        <View style={styles.early}>
          <Icon name="leaf" size={48} />
          <Text variant="body" align="center" color={colors.inkSoft}>
            Pregnancy weeks are counted from the first day of the last period, so in weeks 1 and 2 there’s no baby yet: your
            body is getting ready, and conception usually happens around the end of week 2.
          </Text>
        </View>
      )}
    </Card>
  );
}

function Fact({ icon, label, value }: { icon: 'ruler' | 'weight'; label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={26} />
      <View>
        <Text variant="caption" tone="soft">
          {label}
        </Text>
        <Text variant="bodyStrong">about {value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  strip: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  art: { alignItems: 'center', paddingVertical: spacing.xs },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xl },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  early: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
});
