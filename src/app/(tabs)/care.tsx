import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { ComingSoon } from '@/components/ComingSoon';
import { Icon } from '@/components/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { spacing } from '@/theme';

const HELP = {
  us: { emergency: '911', advice: 'your OB-GYN, midwife or labor and delivery unit' },
  uk: { emergency: '999', advice: 'your midwife or maternity unit, or NHS 111' },
  other: { emergency: 'your local emergency number', advice: 'your midwife, doctor or maternity unit' },
} as const;

export default function Care() {
  const { data: pregnancy } = useActivePregnancy();
  const help = HELP[(pregnancy?.region as keyof typeof HELP) ?? 'other'] ?? HELP.other;

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Care" subtitle="Looking after you, week by week." />
      </Reveal>
      <Reveal index={1}>
        <Card seed="care-call" tone="coral">
          <View style={styles.row}>
            <Icon name="phone" size={34} />
            <Text variant="heading" style={styles.flex}>
              If something feels wrong
            </Text>
          </View>
          <Text variant="body">
            Trust yourself: you know your body. Call {help.advice} straight away, any time of day or night. In an emergency,
            call {help.emergency}.
          </Text>
        </Card>
      </Reveal>
      <Reveal index={2}>
        <ComingSoon
          icon="care"
          title="Guides you can trust"
          points={[
            'Warning signs and when to call, from the CDC and the NHS',
            'Foods to enjoy and foods to avoid',
            'Symptoms from A to Z, with what helps',
            'Exercise, weight gain and your appointment timeline',
          ]}
        />
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
