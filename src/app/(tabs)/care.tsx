import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, type CardTone } from '@/components/Card';
import { Icon, type IconName } from '@/components/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import type { GuideId } from '@/features/content/types';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { spacing } from '@/theme';

const HELP = {
  us: { emergency: '911', advice: 'your OB-GYN, midwife or labor and delivery unit' },
  uk: { emergency: '999', advice: 'your midwife or maternity unit, or NHS 111' },
  other: { emergency: 'your local emergency number', advice: 'your midwife, doctor or maternity unit' },
} as const;

const GUIDES: { id: GuideId; title: string; blurb: string; icon: IconName; tone: CardTone }[] = [
  { id: 'foods', title: 'Food and drink', blurb: 'What to enjoy, limit and avoid, for the US or the UK.', icon: 'leaf', tone: 'leaf' },
  { id: 'symptoms', title: 'Symptoms A to Z', blurb: 'What’s common, what helps, and when to call.', icon: 'info', tone: 'sky' },
  { id: 'appointments', title: 'Appointments and vaccines', blurb: 'Your checkups, scans, tests and vaccines, week by week.', icon: 'flag', tone: 'sea' },
  { id: 'trimesters', title: 'Your trimesters', blurb: 'What each stage brings, for you and the baby.', icon: 'weeks', tone: 'sand' },
  { id: 'exercise', title: 'Staying active', blurb: 'How much, what’s safe, and when to stop.', icon: 'wave', tone: 'mango' },
  { id: 'weight-gain', title: 'Weight gain', blurb: 'Gentle, no-pressure guidance.', icon: 'weight', tone: 'card' },
];

function GuideCard({ id, title, blurb, icon, tone }: (typeof GUIDES)[number]) {
  return (
    <Card seed={`care-${id}`} tone={tone} onPress={() => router.push({ pathname: '/guide/[id]', params: { id } })} accessibilityLabel={`${title}. ${blurb}`}>
      <View style={styles.row}>
        <Icon name={icon} size={32} />
        <View style={styles.flex}>
          <Text variant="subheading">{title}</Text>
          <Text variant="small" tone="soft">
            {blurb}
          </Text>
        </View>
        <Icon name="forward" size={22} wash={false} />
      </View>
    </Card>
  );
}

export default function Care() {
  const { data: pregnancy } = useActivePregnancy();
  const help = HELP[(pregnancy?.region as keyof typeof HELP) ?? 'other'] ?? HELP.other;

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Care" subtitle="Looking after you, week by week." />
      </Reveal>
      <Reveal index={1}>
        <Card seed="care-call" tone="coral" onPress={() => router.push({ pathname: '/guide/[id]', params: { id: 'warning-signs' } })} accessibilityLabel="When to call: warning signs">
          <View style={styles.row}>
            <Icon name="phone" size={34} />
            <Text variant="heading" style={styles.flex}>
              When to call
            </Text>
            <Icon name="forward" size={22} wash={false} />
          </View>
          <Text variant="body">
            Trust yourself: you know your body. If something feels wrong, call {help.advice} straight away, any time of day or night. In an emergency,
            call {help.emergency}.
          </Text>
          <Text variant="smallStrong" tone="primary">
            See the warning signs
          </Text>
        </Card>
      </Reveal>
      {GUIDES.map((g, i) => (
        <Reveal key={g.id} index={Math.min(i + 2, 7)}>
          <GuideCard {...g} />
        </Reveal>
      ))}
      <Reveal index={7}>
        <Card seed="care-loss" tone="paper" onPress={() => router.push({ pathname: '/guide/[id]', params: { id: 'loss-support' } })} accessibilityLabel="If your pregnancy has ended: support">
          <View style={styles.row}>
            <Icon name="heart" size={28} />
            <View style={styles.flex}>
              <Text variant="smallStrong">If your pregnancy has ended</Text>
              <Text variant="small" tone="soft">
                Gentle support, what to expect, and who to talk to.
              </Text>
            </View>
            <Icon name="forward" size={20} wash={false} />
          </View>
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
