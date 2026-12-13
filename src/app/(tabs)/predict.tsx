import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { PREDICTORS, type Predictor } from '@/features/predict/catalog';
import { PEOPLE, useFamily, type Family } from '@/features/predict/family';
import { ConfidenceMeter, MeterLegend, goToPredictor, summary } from '@/features/predict/ui';
import type { Units } from '@/features/sizes/sizes';
import { useToday } from '@/lib/useToday';
import { spacing } from '@/theme';

const GROUPS = [
  { title: 'Real genetics', note: 'Genes that are well understood.', test: (p: Predictor) => p.confidence >= 3 },
  { title: 'Good statistics', note: 'Patterns from large studies.', test: (p: Predictor) => p.confidence === 1 || p.confidence === 2 },
  { title: 'Just for fun', note: 'Folklore, and what scientists found when they tested it.', test: (p: Predictor) => p.confidence === 0 },
];

function answered(family: Family) {
  return PEOPLE.filter((p) => Object.keys(family.people[p] ?? {}).length > 0).length;
}

export default function Predict() {
  const family = useFamily();
  const today = useToday();
  const { data: pregnancy } = useActivePregnancy();
  if (!pregnancy) return null;
  const units = (pregnancy.units as Units) ?? 'metric';
  const count = answered(family);

  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Baby predictors" subtitle="Real genetics, birthday odds, and a few old wives’ tales for fun." />
      </Reveal>
      <Reveal index={1}>
        <Card seed="predict-parents" tone="sand" onPress={() => router.push('/parents')} accessibilityLabel="About the parents. Answer what you know; skip anything.">
          <View style={styles.row}>
            <Icon name="person" size={34} />
            <View style={styles.flex}>
              <Text variant="subheading">About the parents</Text>
              <Text variant="small" tone="soft">
                {count ? `${count} of 6 people answered. ` : ''}Answer what you know and skip anything. Saved on this device only.
              </Text>
            </View>
            <Icon name="forward" size={22} wash={false} />
          </View>
        </Card>
      </Reveal>
      <Reveal index={2}>
        <MeterLegend />
      </Reveal>
      {GROUPS.map((group, g) => (
        <Reveal key={group.title} index={3 + g}>
          <View style={styles.group}>
            <View>
              <Text variant="heading" accessibilityRole="header">
                {group.title}
              </Text>
              <Text variant="small" tone="soft">
                {group.note}
              </Text>
            </View>
            {PREDICTORS.filter(group.test).map((p) => {
              const line = summary(p.id, family, pregnancy, today, units);
              return (
                <Card key={p.id} seed={`predictor-${p.id}`} tone={g === 2 ? 'paper' : 'card'} onPress={() => goToPredictor(p.id)} accessibilityLabel={`${p.title}. ${p.blurb}`}>
                  <View style={styles.row}>
                    <Icon name={p.icon} size={30} />
                    <View style={styles.flex}>
                      <Text variant="subheading">{p.title}</Text>
                      <Text variant="small" tone="soft">
                        {line ?? p.blurb}
                      </Text>
                    </View>
                    <Icon name="forward" size={20} wash={false} />
                  </View>
                  <ConfidenceMeter level={p.confidence} />
                </Card>
              );
            })}
          </View>
        </Reveal>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  group: { gap: spacing.md },
});
