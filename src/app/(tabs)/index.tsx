import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { InlineNotice } from '@/components/InlineNotice';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { WeekHighlight, WeekTodos } from '@/features/content/WeekDetails';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { formatGestationalAge, pregnancyClock, type PregnancyClock } from '@/features/pregnancy/dating';
import { useArtMode } from '@/features/preferences/artMode';
import { ArtModeSwitch, artCaption, artLabel } from '@/features/sizes/ArtModeSwitch';
import { FruitArt, hasBabyArt } from '@/features/sizes/FruitArt';
import { babySize, formatLength, formatWeight, measureLabel, withArticle, type Units } from '@/features/sizes/sizes';
import { SunProgress } from '@/features/today/SunProgress';
import { formatDay } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { spacing, useTheme } from '@/theme';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Hello, night owl';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const TRIMESTER = { 1: 'First trimester', 2: 'Second trimester', 3: 'Third trimester' } as const;

export default function Today() {
  const today = useToday();
  const { isAnonymous } = useAuth();
  const { data: pregnancy } = useActivePregnancy();
  if (!pregnancy) return null;

  const clock = pregnancyClock(pregnancy.due_date, today);
  const units = pregnancy.units as Units;
  const name = pregnancy.nickname?.trim() || 'Baby';

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader eyebrow={greeting()} title={pregnancy.nickname ? `Hello, ${name}` : 'Today'} />
      </Reveal>

      <Reveal index={1}>
        <Card seed="today-sun" tone="card" padding={spacing.lg}>
          <View style={styles.weekRow}>
            <View style={styles.flex}>
              <Text variant="label" tone="soft">
                {TRIMESTER[clock.trimester]}
              </Text>
              <Text variant="title">{clock.week < 1 ? 'Getting ready' : formatGestationalAge(clock.week, clock.dayOfWeek)}</Text>
            </View>
            <WeekBadge week={clock.week} />
          </View>
          <SunProgress
            progress={clock.progress}
            daysToGo={clock.daysToGo}
            dueLabel={formatDay(pregnancy.due_date, { month: 'short', day: 'numeric' })}
          />
          <Text variant="small" tone="soft" align="center">
            Due {formatDay(pregnancy.due_date, { weekday: 'long', month: 'long', day: 'numeric' })}
            {clock.termLabel ? ` · ${clock.termLabel}` : ''}
          </Text>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <SizeCard clock={clock} units={units} name={name} />
      </Reveal>

      <Reveal index={3}>
        <WeekHighlight week={Math.min(42, Math.max(1, clock.week))} link />
      </Reveal>

      {clock.babyDay >= 1 ? (
        <Reveal index={3}>
          <Card seed="today-day" tone="mango" tilt={-0.8}>
            <View style={styles.dayRow}>
              <Icon name="sparkle" size={34} />
              <View style={styles.flex}>
                <Text variant="small" tone="soft">
                  Counting from conception, today is
                </Text>
                <View style={styles.inline}>
                  <Text variant="heading">{name}’s day </Text>
                  <AnimatedNumber value={clock.babyDay} variant="heading" delay={500} />
                </View>
              </View>
            </View>
          </Card>
        </Reveal>
      ) : null}

      {clock.stage === 'due_today' || clock.stage === 'overdue' || clock.stage === 'post_term' ? (
        <Reveal index={4}>
          <InlineNotice
            title="Any day now"
            message="Only about 1 in 20 babies arrive on their due date. Most come within a week or so either side. Keep in touch with your midwife or doctor about next steps."
          />
        </Reveal>
      ) : null}

      {isAnonymous ? (
        <Reveal index={5}>
          <Card seed="today-keep" tone="sea">
            <View style={styles.dayRow}>
              <Icon name="lock" size={30} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">Saved in this browser only</Text>
                <Text variant="small" tone="soft">
                  Add your email to keep {name}’s details safe and open them on any device. No password needed.
                </Text>
              </View>
            </View>
            <Button title="Keep my data" size="sm" variant="secondary" onPress={() => router.push('/settings')} />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={5}>
        <WeekTodos week={Math.min(42, Math.max(1, clock.week))} pregnancyId={pregnancy.id} />
      </Reveal>

      <Reveal index={6}>
        <Card seed="today-call" tone="coral" onPress={() => router.push({ pathname: '/guide/[id]', params: { id: 'warning-signs' } })} accessibilityLabel="When to call your provider">
          <View style={styles.dayRow}>
            <Icon name="phone" size={30} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">When to call your provider</Text>
              <Text variant="small" tone="soft">
                Warning signs and who to call, always one tap away.
              </Text>
            </View>
            <Icon name="forward" size={22} wash={false} />
          </View>
        </Card>
      </Reveal>
    </Screen>
  );
}

function WeekBadge({ week }: { week: number }) {
  const { colors } = useTheme();
  return (
    <Card seed="week-badge" tone="mango" padding={spacing.sm} tilt={3} style={styles.badge}>
      <Text variant="label" align="center" tone="soft">
        Week
      </Text>
      <AnimatedNumber value={Math.max(week, 0)} variant="number" align="center" color={colors.ink} duration={900} />
    </Card>
  );
}

function SizeCard({ clock, units, name }: { clock: PregnancyClock; units: Units; name: string }) {
  const mode = useArtMode();
  const size = babySize(clock.gestationalDays);

  if (!size) {
    return (
      <Card seed="today-size-early" tone="sand">
        <Text variant="heading">{clock.week < 2 ? 'Your body is getting ready' : 'A brand-new beginning'}</Text>
        <Text variant="body">
          {clock.week < 2
            ? 'Pregnancy weeks are counted from the first day of your last period, so conception usually happens around the end of week 2.'
            : `${name} is a tiny ball of cells, smaller than a poppy seed, travelling to the womb to settle in.`}
        </Text>
      </Card>
    );
  }

  const showingBaby = mode === 'baby' && hasBabyArt(size.week);

  return (
    <Card seed="today-size" tone="card">
      <Text variant="label" tone="soft">
        {name} is about the size of
      </Text>
      <Text variant="title">{withArticle(size.fruit)}</Text>
      <ArtModeSwitch />
      <View style={styles.hand}>
        <FruitArt week={size.week} width={290} mode={mode} units={units} label={artLabel(showingBaby, size.week, size.fruit.name)} />
      </View>
      <View style={styles.facts}>
        <Fact icon="ruler" label={measureLabel(size.measure)} value={formatLength(size.lengthCm, units)} />
        {size.weightG ? <Fact icon="weight" label="Weight" value={formatWeight(size.weightG, units)} /> : null}
      </View>
      <Text variant="caption" tone="faint" align="center">
        {artCaption(showingBaby)}
      </Text>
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
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: { minWidth: 76 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inline: { flexDirection: 'row', alignItems: 'baseline' },
  hand: { alignItems: 'center', paddingVertical: spacing.sm },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xl },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
