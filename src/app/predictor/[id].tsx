import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { SourceList } from '@/components/SourceList';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { REFERENCES, predictorById } from '@/features/predict/catalog';
import { useFamily } from '@/features/predict/family';
import { ConfidenceMeter, PredictorInputs, PredictorResult } from '@/features/predict/ui';
import type { Units } from '@/features/sizes/sizes';
import { useToday } from '@/lib/useToday';
import { spacing } from '@/theme';

const NEEDS_INPUT = new Set(['eyes', 'blood', 'red-hair', 'color-vision', 'bitter-taste', 'milk', 'left-handed', 'height', 'twins', 'chinese-chart', 'mayan']);

export default function PredictorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const predictor = predictorById(id ?? '');
  const family = useFamily();
  const today = useToday();
  const { data: pregnancy } = useActivePregnancy();

  if (!predictor || !pregnancy) {
    return (
      <Screen>
        <PageHeader back title="Not found" subtitle="That predictor isn't here." />
      </Screen>
    );
  }
  const units = (pregnancy.units as Units) ?? 'metric';

  return (
    <Screen>
      <Reveal index={0}>
        <PageHeader back title={predictor.title} subtitle={predictor.blurb} />
      </Reveal>
      <Reveal index={1}>
        <ConfidenceMeter level={predictor.confidence} />
      </Reveal>
      {NEEDS_INPUT.has(predictor.id) ? (
        <Reveal index={2}>
          <Card seed={`inputs-${predictor.id}`} tone="sand">
            <Text variant="heading" accessibilityRole="header">
              Your answers
            </Text>
            <Text variant="small" tone="soft">
              Skip anything you don’t know. Saved on this device only, and shared by all the predictors.
            </Text>
            <PredictorInputs id={predictor.id} family={family} units={units} />
          </Card>
        </Reveal>
      ) : null}
      <Reveal index={3}>
        <Card seed={`result-${predictor.id}`} tone={predictor.confidence === 0 ? 'mango' : 'sky'}>
          <Text variant="heading" accessibilityRole="header">
            {predictor.confidence === 0 ? 'The verdict' : 'The chances'}
          </Text>
          <PredictorResult id={predictor.id} family={family} pregnancy={pregnancy} units={units} today={today} />
        </Card>
      </Reveal>
      <Reveal index={4}>
        <Card seed={`how-${predictor.id}`} tone="card">
          <Text variant="subheading">How it works</Text>
          <Text variant="body">{predictor.how}</Text>
          <Text variant="subheading">What it can’t tell you</Text>
          <Text variant="body">{predictor.caveat}</Text>
        </Card>
      </Reveal>
      <View style={styles.sources}>
        <SourceList sources={predictor.sources.map((key) => REFERENCES[key]).filter(Boolean)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sources: { paddingHorizontal: spacing.sm },
});
