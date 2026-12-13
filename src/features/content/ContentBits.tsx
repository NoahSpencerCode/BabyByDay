import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text, type TextProps } from '@/components/Text';
import { haptics } from '@/lib/haptics';
import { radii, spacing, useTheme } from '@/theme';

import type { Claim, Source } from './types';

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (n: number) => String(n).split('').map((d) => SUPER[Number(d)]).join('');

/** Numbers each source in the order the file lists them. */
export function sourceNumbers(sources: Record<string, Source>) {
  return Object.fromEntries(Object.keys(sources).map((key, i) => [key, i + 1]));
}

/** A claim's text with small source numbers after it, matching the list at the end of the page. */
export function ClaimText({ claim, numbers, ...rest }: { claim: Claim; numbers: Record<string, number> } & TextProps) {
  const refs = claim.cite.map((key) => numbers[key]).filter(Boolean);
  return (
    <Text {...rest}>
      {claim.text}
      {refs.length ? (
        <Text variant="caption" tone="faint" accessibilityLabel={`Sources ${refs.join(' and ')}`}>
          {' '}
          {refs.map(superscript).join('˙')}
        </Text>
      ) : null}
    </Text>
  );
}

export function sourceLinks(sources: Record<string, Source>) {
  return Object.values(sources).map((s) => ({ title: s.title, url: s.url, publisher: s.publisher }));
}

/** A to-do with a drawn tick box. */
export function CheckRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onToggle();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={styles.row}>
      <View style={[styles.box, { borderColor: colors.ink, backgroundColor: checked ? colors.primary : colors.card }]}>
        {checked ? <Icon name="check" size={18} wash={false} color={colors.primaryInk} /> : null}
      </View>
      <Text variant="body" tone={checked ? 'soft' : 'default'} style={[styles.flex, checked ? styles.done : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 4 },
  box: { width: 26, height: 26, borderRadius: radii.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  flex: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
});
