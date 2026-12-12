import { StyleSheet, View } from 'react-native';

import { palette, radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type InlineNoticeProps = {
  tone?: 'info' | 'success' | 'error';
  message: string;
  title?: string;
  icon?: IconName;
};

/**
 * Status in the flow of the page, never on top of it: BabyByDay has no
 * toasts or pop-ups. Screen readers hear it when it appears.
 */
export function InlineNotice({ tone = 'info', message, title, icon }: InlineNoticeProps) {
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const fill = {
    info: dark ? '#17505A' : palette.seaGlass,
    success: dark ? '#1F4A2C' : '#D7EFC9',
    error: dark ? '#4A2A26' : '#FBD3C4',
  }[tone];
  const glyph: IconName = icon ?? (tone === 'success' ? 'check' : tone === 'error' ? 'info' : 'sparkle');

  return (
    <DrawnBox
      seed={`notice-${tone}`}
      fill={fill}
      stroke={tone === 'error' ? colors.danger : colors.ink}
      radius={radii.md}
      style={styles.box}
      accessibilityLiveRegion="polite"
      accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <View style={styles.row}>
        <Icon name={glyph} size={22} color={tone === 'error' ? colors.danger : colors.ink} wash={false} />
        <View style={styles.text}>
          {title ? <Text variant="bodyStrong">{title}</Text> : null}
          <Text variant="small">{message}</Text>
        </View>
      </View>
    </DrawnBox>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  text: { flex: 1, gap: 2 },
});
