import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, type CardTone } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SourceList } from '@/components/SourceList';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { ClaimText, sourceLinks, sourceNumbers } from '@/features/content/ContentBits';
import { guide as loadGuide } from '@/features/content/load';
import { REGIONAL_GUIDES, type GuideSection } from '@/features/content/types';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { spacing } from '@/theme';

const TONE: Record<NonNullable<GuideSection['tone']>, CardTone> = { urgent: 'coral', caution: 'mango', good: 'leaf', info: 'card' };

export default function GuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const guide = loadGuide(id ?? '');
  const { data: pregnancy } = useActivePregnancy();
  const [region, setRegion] = useState<'us' | 'uk'>(pregnancy?.region === 'uk' ? 'uk' : 'us');
  const [filter, setFilter] = useState('');

  if (!guide) {
    return (
      <Screen>
        <PageHeader back title="Not found" subtitle="That guide isn't here." />
      </Screen>
    );
  }

  const numbers = sourceNumbers(guide.sources);
  const regional = REGIONAL_GUIDES.includes(guide.id) || guide.sections.some((s) => s.region);
  const sections = guide.sections.filter((s) => !s.region || s.region === region);
  const long = guide.sections.some((s) => s.items.length > 14);
  const query = filter.trim().toLowerCase();

  return (
    <Screen>
      <Reveal index={0}>
        <PageHeader back title={guide.title} subtitle={guide.summary} />
      </Reveal>
      {regional ? (
        <Reveal index={1}>
          <View style={styles.regions}>
            <Segmented
              accessibilityLabel="Whose guidance to show"
              value={region}
              onChange={setRegion}
              options={[
                { value: 'us', label: 'US guidance' },
                { value: 'uk', label: 'UK guidance' },
              ]}
            />
            {pregnancy?.region === 'other' ? (
              <Text variant="caption" tone="soft" align="center">
                Guidance where you live may differ; your midwife or doctor knows the local advice.
              </Text>
            ) : null}
          </View>
        </Reveal>
      ) : null}
      {long ? (
        <Reveal index={1}>
          <TextField label="Find" placeholder="Search this guide" value={filter} onChangeText={setFilter} autoCorrect={false} accessibilityLabel="Search this guide" />
        </Reveal>
      ) : null}
      {sections.map((section, s) => {
        const items = query ? section.items.filter((item) => `${item.title ?? ''} ${item.text}`.toLowerCase().includes(query)) : section.items;
        if (!items.length) return null;
        return (
          <Reveal key={section.heading} index={Math.min(s + 2, 6)}>
            <Card seed={`guide-${guide.id}-${s}`} tone={TONE[section.tone ?? 'info']}>
              <View style={styles.head}>
                {section.tone === 'urgent' ? <Icon name="phone" size={28} /> : null}
                <Text variant="heading" accessibilityRole="header" style={styles.flex}>
                  {section.heading}
                </Text>
              </View>
              {section.intro ? <ClaimText claim={section.intro} numbers={numbers} variant="body" /> : null}
              <View style={styles.items}>
                {items.map((item, i) => (
                  <View key={`${item.title ?? ''}-${i}`} style={styles.item}>
                    {item.title ? <Text variant="bodyStrong">{item.title}</Text> : null}
                    <ClaimText claim={{ text: item.text, cite: item.cite }} numbers={numbers} variant="body" />
                    {item.call ? (
                      <View style={styles.call}>
                        <Icon name="phone" size={18} wash={false} />
                        <ClaimText claim={item.call} numbers={numbers} variant="small" tone="soft" style={styles.flex} />
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            </Card>
          </Reveal>
        );
      })}
      <View style={styles.sources}>
        <SourceList sources={sourceLinks(guide.sources)} reviewed={guide.reviewed} />
        <Text variant="caption" tone="faint">
          General information, not medical advice. If something feels wrong, call your midwife or doctor; in an emergency, call {region === 'uk' ? '999' : '911'}.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  regions: { gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  items: { gap: spacing.md },
  item: { gap: 2 },
  call: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginTop: 2 },
  sources: { gap: spacing.sm, paddingHorizontal: spacing.sm },
});
