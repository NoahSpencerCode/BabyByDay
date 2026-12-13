import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fonts, radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { Text } from './Text';

type TextFieldProps = TextInputProps & {
  label: string;
  /** Shown under the field in red; replaces the hint. */
  error?: string | null;
  hint?: string;
};

/** A labelled text box with a drawn outline that darkens while you type in it. */
export function TextField({ label, error, hint, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text variant="smallStrong">{label}</Text>
      <DrawnBox
        seed={`field-${label}`}
        fill={colors.card}
        stroke={error ? colors.danger : focused ? colors.primaryDeep : colors.ink}
        strokeWidth={focused ? 2.6 : 2}
        radius={radii.md}>
        <TextInput
          {...rest}
          accessibilityLabel={label}
          placeholderTextColor={colors.inkFaint}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { color: colors.ink }, style]}
        />
      </DrawnBox>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="soft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    fontFamily: fonts.bodyMedium,
    fontSize: 17,
    // RN Web draws a focus ring; the drawn outline already shows focus.
    outlineWidth: 0,
  } as object,
});
