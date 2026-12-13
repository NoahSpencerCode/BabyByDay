import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { SourceList } from '@/components/SourceList';
import { Text } from '@/components/Text';
import { BabyViewer } from '@/features/baby3d/BabyViewer';
import { DaySlider } from '@/features/baby3d/DaySlider';
import { BABY3D_SOURCES, DUE_DAY, FIRST_DAY, LAST_DAY, MILESTONES, describeDay, gestationalAge } from '@/features/baby3d/timeline';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { pregnancyClock } from '@/features/pregnancy/dating';
import { FIRST_FRUIT_WEEK, babySize, formatLength, formatWeight, measureLabel, type Units } from '@/features/sizes/sizes';
import { useToday } from '@/lib/useToday';
import { layout, spacing, useIsWide } from '@/theme';

const clampDay = (day: number) => Math.min(LAST_DAY, Math.max(FIRST_DAY, Math.round(day)));

export default function Baby() {
  const today = useToday();
  const params = useLocalSearchParams<{ day?: string }>();
  const { data: pregnancy } = useActivePregnancy();
  const clock = pregnancy ? pregnancyClock(pregnancy.due_date, today) : null;
  const todayDay = clock && clock.babyDay >= FIRST_DAY ? clampDay(clock.babyDay) : null;
  const requested = Number(params.day);
  const [day, setDay] = useState(Number.isFinite(requested) && requested >= 1 ? clampDay(requested) : (todayDay ?? 1));
  const units = (pregnancy?.units as Units) ?? 'metric';
  const isWide = useIsWide();
  const { width } = useWindowDimensions();
  const available = (isWide ? Math.min(width - layout.sidebarWidth, layout.maxContentWidth) : width) - spacing.lg * 4;
  const viewerSize = Math.max(220, Math.min(440, available));
  const age = gestationalAge(day);
  const note = describeDay(day);
  const size = babySize(day + 13);

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Your baby in 3D" subtitle={`Day ${day} after conception · ${age.week} weeks ${age.dayOfWeek} ${age.dayOfWeek === 1 ? 'day' : 'days'} pregnant`} />
      </Reveal>
      <Reveal index={1}>
        <Card seed="baby-3d" tone="card" padding={spacing.md}>
          <View style={styles.center}>
            <BabyViewer day={day} size={viewerSize} />
          </View>
          <Text variant="caption" tone="faint" align="center">
            Drag to turn · pinch or scroll to zoom · double-tap to reset
          </Text>
        </Card>
      </Reveal>
      <Reveal index={2}>
        <Card seed="baby-slider" tone="sea">
          <View style={styles.dayRow}>
            <IconButton icon="back" accessibilityLabel="Previous day" size={40} disabled={day <= FIRST_DAY} onPress={() => setDay(clampDay(day - 1))} />
            <View style={styles.flex}>
              <Text variant="heading" align="center">
                Day {day}
              </Text>
              <Text variant="caption" tone="soft" align="center">
                {day === todayDay ? 'Today' : day === DUE_DAY ? 'Due date' : `${age.week} weeks ${age.dayOfWeek} days`}
              </Text>
            </View>
            <IconButton icon="forward" accessibilityLabel="Next day" size={40} disabled={day >= LAST_DAY} onPress={() => setDay(clampDay(day + 1))} />
          </View>
          <DaySlider value={day} min={FIRST_DAY} max={LAST_DAY} onChange={setDay} marks={MILESTONES.map((m) => m.day)} today={todayDay} label="Day after conception" />
          <Milestones day={day} onPick={setDay} todayDay={todayDay} />
        </Card>
      </Reveal>
      <Reveal index={3}>
        <Card seed="baby-today" tone="sand" tilt={-0.5}>
          <Text variant="label" tone="soft">
            {day === todayDay ? 'What’s happening today' : `What’s happening on day ${day}`}
          </Text>
          <Text variant="heading" accessibilityRole="header">
            {note.title}
          </Text>
          <Text variant="body">{note.text}</Text>
          {size ? (
            <View style={styles.facts}>
              <View style={styles.fact}>
                <Icon name="ruler" size={24} />
                <Text variant="small">
                  {measureLabel(size.measure)}: about {formatLength(size.lengthCm, units)}
                </Text>
              </View>
              {size.weightG ? (
                <View style={styles.fact}>
                  <Icon name="weight" size={24} />
                  <Text variant="small">Weight: about {formatWeight(size.weightG, units)}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>
      </Reveal>
      {age.week >= FIRST_FRUIT_WEEK ? (
        <Reveal index={4}>
          <Button
            title="See it at true size in a hand"
            variant="secondary"
            icon={<Icon name="sparkle" size={22} wash={false} />}
            onPress={() => router.push({ pathname: '/weeks', params: { week: String(Math.min(42, age.week)) } })}
            style={styles.center}
          />
        </Reveal>
      ) : null}
      <Reveal index={5}>
        <View style={styles.footnote}>
          <Text variant="caption" tone="soft">
            A drawing built from embryology measurements (Carnegie stages for the first eight weeks, then body proportions week by week), simplified and
            not a scan. Real babies vary.
          </Text>
          <SourceList sources={BABY3D_SOURCES} />
        </View>
      </Reveal>
    </Screen>
  );
}

function Milestones({ day, onPick, todayDay }: { day: number; onPick: (day: number) => void; todayDay: number | null }) {
  const scroller = useRef<ScrollViewInstance>(null);
  const positions = useRef<Record<number, number>>({});
  const current = [...MILESTONES].reverse().find((m) => day >= m.day)?.day ?? 1;
  useEffect(() => {
    const x = positions.current[current];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 60), animated: true });
  }, [current]);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Milestones">
      {todayDay !== null ? <Chip label="Today" icon="today" selected={day === todayDay} onPress={() => onPick(todayDay)} /> : null}
      {MILESTONES.map((m) => (
        <View key={m.day} onLayout={(e) => (positions.current[m.day] = e.nativeEvent.layout.x)}>
          <Chip label={`${m.label} · day ${m.day}`} selected={m.day === current} onPress={() => onPick(m.day)} />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', alignSelf: 'center' },
  flex: { flex: 1 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.lg },
  facts: { gap: spacing.xs, marginTop: spacing.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footnote: { gap: spacing.sm, paddingHorizontal: spacing.sm },
});
