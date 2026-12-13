import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { PERSON_LABEL, PEOPLE, clearFamily, useFamily, type PersonId } from '@/features/predict/family';
import { MotherAge, PredictorInputs, TraitChoice } from '@/features/predict/ui';
import type { Units } from '@/features/sizes/sizes';
import { spacing } from '@/theme';

const YES_NO = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
];

export default function Parents() {
  const family = useFamily();
  const { data: pregnancy } = useActivePregnancy();
  const units = (pregnancy?.units as Units) ?? 'metric';
  const [confirming, setConfirming] = useState(false);

  const person = (p: PersonId) => (
    <Card key={p} seed={`parent-${p}`} tone={p === 'mother' || p === 'father' ? 'card' : 'paper'}>
      <Text variant="heading" accessibilityRole="header">
        {PERSON_LABEL[p]}
      </Text>
      <View style={styles.list}>
        <TraitChoice family={family} person={p} field="eyes" label="Eye color" options={[{ value: 'brown', label: 'Brown' }, { value: 'green', label: 'Green or hazel' }, { value: 'blue', label: 'Blue or gray' }]} />
        <TraitChoice family={family} person={p} field="redHair" label="Red hair" options={YES_NO} />
        <TraitChoice family={family} person={p} field="blood" label="Blood type" options={['A', 'B', 'AB', 'O'].map((v) => ({ value: v as 'A', label: v }))} />
        <TraitChoice family={family} person={p} field="rhNegative" label="Rh factor" options={[{ value: false, label: 'Rh positive' }, { value: true, label: 'Rh negative' }]} />
        <TraitChoice family={family} person={p} field="leftHanded" label="Left-handed" options={YES_NO} />
        <TraitChoice family={family} person={p} field="colorBlind" label="Red–green color blind" options={YES_NO} />
        <TraitChoice family={family} person={p} field="digestsMilk" label="Drinks milk without trouble" options={YES_NO} />
        <TraitChoice family={family} person={p} field="bitterTaster" label="Raw broccoli or tonic water tastes strongly bitter" options={YES_NO} />
      </View>
    </Card>
  );

  return (
    <Screen>
      <Reveal index={0}>
        <PageHeader back title="About the parents" subtitle="For the genetics predictors. Answer what you know, skip anything." />
      </Reveal>
      <Reveal index={1}>
        <Text variant="small" tone="soft">
          These are the baby’s biological parents and grandparents. If you used a donor, answer for the donor if you know, or skip. Everything stays on this
          device.
        </Text>
      </Reveal>
      <Reveal index={2}>
        <Card seed="parents-numbers" tone="sand">
          <Text variant="heading">Heights and age</Text>
          <PredictorInputs id="height" family={family} units={units} />
          <MotherAge family={family} />
        </Card>
      </Reveal>
      {PEOPLE.map((p, i) => (
        <Reveal key={p} index={Math.min(3 + i, 7)}>
          {person(p)}
        </Reveal>
      ))}
      <Reveal index={7}>
        <View style={styles.clear}>
          {confirming ? (
            <View style={styles.confirm}>
              <Text variant="body">Clear every answer on this page?</Text>
              <View style={styles.buttons}>
                <Button title="Keep them" variant="secondary" size="sm" onPress={() => setConfirming(false)} />
                <Button
                  title="Clear answers"
                  variant="danger"
                  size="sm"
                  onPress={() => {
                    void clearFamily();
                    setConfirming(false);
                  }}
                />
              </View>
            </View>
          ) : (
            <Button title="Clear all answers…" variant="ghost" size="sm" onPress={() => setConfirming(true)} />
          )}
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  clear: { alignItems: 'center' },
  confirm: { gap: spacing.sm, alignItems: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
