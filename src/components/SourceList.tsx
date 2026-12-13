import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Text } from './Text';

export type SourceLink = { title: string; url: string; publisher?: string };

/** Opens a source in the browser (a new tab on the web). Sources are the only outside links. */
export function openSource(url: string) {
  void Linking.openURL(url).catch(() => {});
}

/** A short, numbered list of sources, each one tappable. */
export function SourceList({ sources, title = 'Sources', reviewed }: { sources: SourceLink[]; title?: string; reviewed?: string }) {
  if (sources.length === 0 && !reviewed) return null;
  return (
    <View style={styles.list}>
      {sources.length ? (
        <Text variant="label" tone="soft">
          {title}
        </Text>
      ) : null}
      {sources.map((source, i) => (
        <Pressable key={source.url} onPress={() => openSource(source.url)} accessibilityRole="link" accessibilityLabel={`${source.publisher ? `${source.publisher}: ` : ''}${source.title}, opens in your browser`} style={styles.row}>
          <Text variant="caption" tone="faint" style={styles.number}>
            {i + 1}.
          </Text>
          <Text variant="caption" tone="primary" style={styles.flex}>
            {source.publisher ? `${source.publisher}: ` : ''}
            {source.title}
          </Text>
        </Pressable>
      ))}
      {reviewed ? (
        <Text variant="caption" tone="faint">
          Last reviewed {new Date(`${reviewed}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.xs, paddingVertical: 2 },
  number: { minWidth: 18 },
  flex: { flex: 1, textDecorationLine: 'underline' },
});
