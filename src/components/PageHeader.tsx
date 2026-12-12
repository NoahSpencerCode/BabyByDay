import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing, useIsWide } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

type PageHeaderProps = {
  title: string;
  /** A small line above the title, e.g. "Week 12 · Day 3". */
  eyebrow?: string;
  subtitle?: string;
  /** Show the back button instead of the profile badge. */
  back?: boolean;
  right?: ReactNode;
};

/** The top of a page: title, and on phones the profile badge that opens settings. */
export function PageHeader({ title, eyebrow, subtitle, back = false, right }: PageHeaderProps) {
  const isWide = useIsWide();
  return (
    <View style={styles.row}>
      {back ? (
        <IconButton
          icon="back"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      ) : null}
      <View style={styles.text}>
        {eyebrow ? <Text variant="label" tone="soft">{eyebrow}</Text> : null}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" tone="soft">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (!back && !isWide ? <IconButton icon="person" accessibilityLabel="You and settings" onPress={() => router.push('/settings')} /> : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
