import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, type CardTone } from '@/components/Card';
import { Icon, type IconName } from '@/components/Icon';
import { SourceList } from '@/components/SourceList';
import { Text } from '@/components/Text';
import type { Region } from '@/features/pregnancy/api';
import { spacing } from '@/theme';

import { toggleTodo, useTodos } from './checklist';
import { CheckRow, ClaimText, sourceLinks, sourceNumbers } from './ContentBits';
import { weekContent } from './load';
import type { Claim } from './types';

function Section({ icon, title, tone, seed, children }: { icon: IconName; title: string; tone: CardTone; seed: string; children: ReactNode }) {
  return (
    <Card seed={seed} tone={tone}>
      <View style={styles.head}>
        <Icon name={icon} size={30} />
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

function Claims({ claims, numbers }: { claims: Claim[]; numbers: Record<string, number> }) {
  return (
    <View style={styles.claims}>
      {claims.map((claim) => (
        <ClaimText key={claim.text} claim={claim} numbers={numbers} variant="body" />
      ))}
    </View>
  );
}

/** The week's headline and summary (Today shows it too). */
export function WeekHighlight({ week, link }: { week: number; link?: boolean }) {
  const content = weekContent(week);
  if (!content) return null;
  const numbers = sourceNumbers(content.sources);
  return (
    <Card
      seed={`highlight-${week}`}
      tone="sky"
      onPress={link ? () => router.push({ pathname: '/weeks', params: { week: String(week) } }) : undefined}
      accessibilityLabel={link ? `Week ${week}: ${content.title}. Open the week` : undefined}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="label" tone="soft">
            Week {week}
          </Text>
          <Text variant="heading">{content.title}</Text>
        </View>
        {link ? <Icon name="forward" size={22} wash={false} /> : null}
      </View>
      <ClaimText claim={content.highlight} numbers={numbers} variant="body" />
    </Card>
  );
}

/** The week's to-dos, ticked off on this device. */
export function WeekTodos({ week, pregnancyId }: { week: number; pregnancyId: string | undefined }) {
  const done = useTodos(pregnancyId, week);
  const content = weekContent(week);
  if (!content || !pregnancyId) return null;
  return (
    <Section icon="check" title="To-dos this week" tone="sand" seed={`todo-${week}`}>
      <View>
        {content.todo.map((item, i) => (
          <CheckRow key={item} label={item} checked={done.has(i)} onToggle={() => toggleTodo(pregnancyId, week, i)} />
        ))}
      </View>
      <Text variant="caption" tone="faint">
        Ticks are saved on this device.
      </Text>
    </Section>
  );
}

/** Everything for a week below the size card: baby, body, symptoms, food, appointments, myth. */
export function WeekDetails({ week, region, pregnancyId }: { week: number; region: Region; pregnancyId: string | undefined }) {
  const content = weekContent(week);
  if (!content) return null;
  const numbers = sourceNumbers(content.sources);
  const visits = content.appointments;
  const regions: ('us' | 'uk')[] = region === 'uk' ? ['uk'] : region === 'us' ? ['us'] : ['us', 'uk'];
  const anyVisits = regions.some((r) => visits[r].length > 0);

  return (
    <View style={styles.stack}>
      <WeekHighlight week={week} />
      <Section icon="baby" title={week <= 2 ? 'Getting ready' : 'Your baby'} tone="card" seed={`baby-${week}`}>
        <Claims claims={content.baby} numbers={numbers} />
      </Section>
      <Section icon="heart" title="Your body" tone="leaf" seed={`body-${week}`}>
        <Claims claims={content.body} numbers={numbers} />
        {content.symptoms.length ? (
          <View style={styles.claims}>
            <Text variant="subheading">Symptoms and what helps</Text>
            {content.symptoms.map((s) => (
              <View key={s.name} style={styles.symptom}>
                <Text variant="bodyStrong">{s.name}</Text>
                <ClaimText claim={s.helps} numbers={numbers} variant="body" />
              </View>
            ))}
          </View>
        ) : null}
      </Section>
      <Section icon="leaf" title="Food tip" tone="mango" seed={`food-${week}`}>
        <Claims claims={content.food} numbers={numbers} />
      </Section>
      <Section icon="flag" title="Appointments and tests" tone="sea" seed={`visits-${week}`}>
        {anyVisits ? (
          regions.map((r) =>
            visits[r].length ? (
              <View key={r} style={styles.claims}>
                {regions.length > 1 ? <Text variant="label" tone="soft">{r === 'us' ? 'In the US' : 'In the UK'}</Text> : null}
                <Claims claims={visits[r]} numbers={numbers} />
              </View>
            ) : null,
          )
        ) : (
          <Text variant="body" tone="soft">
            No routine appointments usually start this week.
          </Text>
        )}
      </Section>
      <WeekTodos week={week} pregnancyId={pregnancyId} />
      <Section icon="sparkle" title="Myth-buster" tone="coral" seed={`myth-${week}`}>
        <Text variant="bodyStrong">“{content.myth.myth}”</Text>
        <ClaimText claim={content.myth.fact} numbers={numbers} variant="body" />
      </Section>
      <View style={styles.sources}>
        <SourceList sources={sourceLinks(content.sources)} reviewed={content.reviewed} />
        <Text variant="caption" tone="faint">
          General information, not medical advice. If something feels wrong, call your midwife or doctor.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  claims: { gap: spacing.sm },
  symptom: { gap: 2 },
  sources: { gap: spacing.sm, paddingHorizontal: spacing.sm },
});
