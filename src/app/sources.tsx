import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { SourceList, type SourceLink } from '@/components/SourceList';
import { Text } from '@/components/Text';
import { BABY3D_SOURCES } from '@/features/baby3d/timeline';
import { guide, weekContent } from '@/features/content/load';
import { GUIDE_IDS, type Source } from '@/features/content/types';
import { REFERENCES } from '@/features/predict/catalog';
import { spacing } from '@/theme';

/** Every source the health content cites, once each, grouped by publisher. */
function allSources(): { publisher: string; sources: SourceLink[] }[] {
  const byUrl = new Map<string, Source>();
  const add = (sources: Record<string, Source>) => Object.values(sources).forEach((s) => byUrl.has(s.url) || byUrl.set(s.url, s));
  for (let w = 1; w <= 42; w++) {
    const week = weekContent(w);
    if (week) add(week.sources);
  }
  for (const id of GUIDE_IDS) {
    const g = guide(id);
    if (g) add(g.sources);
  }
  const groups = new Map<string, SourceLink[]>();
  for (const s of byUrl.values()) groups.set(s.publisher, [...(groups.get(s.publisher) ?? []), { title: s.title, url: s.url }]);
  return [...groups.entries()]
    .map(([publisher, sources]) => ({ publisher, sources: sources.sort((a, b) => a.title.localeCompare(b.title)) }))
    .sort((a, b) => b.sources.length - a.sources.length);
}

export default function Sources() {
  const groups = useMemo(() => allSources(), []);
  return (
    <Screen maxWidth={720}>
      <Reveal index={0}>
        <PageHeader back title="Sources and reviews" subtitle="Where every health fact comes from, and how we check it." />
      </Reveal>
      <Reveal index={1}>
        <Card seed="sources-policy" tone="sea">
          <Text variant="heading">How the health content is made</Text>
          <Text variant="body">
            Every health statement in BabyByDay cites the pages that back it: public health bodies (the NHS, NICE, UKHSA, the CDC, the FDA, the NIH and
            MedlinePlus, the WHO) and peer-reviewed research. Where US and UK guidance differ, the app shows each region’s own advice.
          </Text>
          <Text variant="body">
            The text was drafted with AI writing tools and then checked line by line against each cited page by a separate AI reviewer, with automated tests
            that make sure every statement has a source. It hasn’t yet been reviewed by a clinician. Each page shows when it was last reviewed.
          </Text>
          <Text variant="body">
            Some US guidance is changing or debated, such as COVID-19 vaccination in pregnancy. There, we say what the sources say and suggest talking it
            through with your provider.
          </Text>
          <Text variant="body">
            Predictors show how sure they are, from real genetics to just for fun. The 3D baby and the size pictures are drawn from embryology measurements:
            simplified, never a scan.
          </Text>
          <Text variant="bodyStrong">
            BabyByDay is general information, not medical advice. If something feels wrong, call your midwife or doctor.
          </Text>
        </Card>
      </Reveal>
      {groups.map((g, i) => (
        <Reveal key={g.publisher} index={Math.min(2 + i, 7)}>
          <View style={styles.group}>
            <Text variant="subheading">{g.publisher === 'Journal' ? 'Research papers' : g.publisher === 'Charity' ? 'Support organizations' : g.publisher}</Text>
            <SourceList title={`${g.sources.length} ${g.sources.length === 1 ? 'page' : 'pages'}`} sources={g.sources} />
          </View>
        </Reveal>
      ))}
      <Reveal index={7}>
        <View style={styles.group}>
          <Text variant="subheading">Predictors</Text>
          <SourceList title="Studies and references" sources={Object.values(REFERENCES)} />
        </View>
      </Reveal>
      <Reveal index={7}>
        <View style={styles.group}>
          <Text variant="subheading">The 3D baby</Text>
          <SourceList title="Embryology references" sources={BABY3D_SOURCES} />
        </View>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs, paddingHorizontal: spacing.sm },
});
