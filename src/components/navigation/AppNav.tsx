import { router } from 'expo-router';
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { haptics } from '@/lib/haptics';
import { fonts, layout, palette, radii, spacing, springs, useTheme } from '@/theme';

import { DrawnBox } from '../drawn/DrawnBox';
import { Icon, type IconName } from '../Icon';
import { IslandEmblem } from '../IslandEmblem';
import { usePressSink } from '../motion/usePressSink';
import { Text } from '../Text';

type NavButtonProps = TabTriggerSlotProps & {
  icon: IconName;
  label: string;
  variant: 'bar' | 'center' | 'sidebar';
};

/**
 * Spring values for a tab: `on` eases between unselected and selected, and
 * `kick` gives a quick hop each time the tab becomes selected.
 */
function useTabMotion(isFocused: boolean) {
  const on = useSharedValue(isFocused ? 1 : 0);
  const kick = useSharedValue(0);
  useEffect(() => {
    on.set(withSpring(isFocused ? 1 : 0, springs.bouncy));
    if (isFocused) kick.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, springs.wobbly)));
  }, [isFocused, kick, on]);
  return { on, kick };
}

/** A tab. The selected one hops, takes its color wash and gets a drawn underline. */
export function NavButton({ icon, label, variant, isFocused = false, href: _href, ref: _ref, onPress, ...rest }: NavButtonProps) {
  const { colors } = useTheme();
  const { on, kick } = useTabMotion(isFocused);
  const sink = usePressSink();
  const press: NavButtonProps['onPress'] = (event) => {
    haptics.select();
    onPress?.(event);
  };

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -kick.get() * 6 - on.get() * 1.5 }, { scale: 1 + kick.get() * 0.16 }, { rotate: `${kick.get() * -8}deg` }],
  }));
  const centerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + kick.get() * 0.1 }, { rotate: `${kick.get() * -14}deg` }],
  }));

  if (variant === 'center') {
    return (
      <Pressable
        {...rest}
        onPress={press}
        onPressIn={sink.onPressIn}
        onPressOut={sink.onPressOut}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: isFocused }}
        style={styles.centerHost}>
        <Animated.View style={centerStyle}>
          <DrawnBox
            seed="tab-center"
            fill={isFocused ? palette.coral : colors.wash.mango}
            strokeWidth={2.6}
            radius={radii.pill}
            shadow
            press={sink.press}
            style={styles.center}>
            <Icon name={icon} size={34} wash={isFocused ? '#FFE9DE' : '#FFF1D6'} />
          </DrawnBox>
        </Animated.View>
        <Text style={[styles.barLabel, { fontFamily: isFocused ? fonts.bodyHeavy : fonts.bodyMedium }]} color={isFocused ? colors.ink : colors.inkSoft}>
          {label}
        </Text>
      </Pressable>
    );
  }

  if (variant === 'bar') {
    return (
      <Pressable
        {...rest}
        onPress={press}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: isFocused }}
        style={styles.barButton}>
        <Animated.View style={iconStyle}>
          <Icon name={icon} size={26} wash={isFocused} />
        </Animated.View>
        <Text
          numberOfLines={1}
          style={[styles.barLabel, { fontFamily: isFocused ? fonts.bodyHeavy : fonts.bodyMedium }]}
          color={isFocused ? colors.ink : colors.inkSoft}>
          {label}
        </Text>
        <Underline color={colors.primary} width={34} on={on} />
      </Pressable>
    );
  }

  return (
    <Pressable
      {...rest}
      onPress={press}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={styles.sideButton}>
      <Animated.View style={iconStyle}>
        <Icon name={icon} size={28} wash={isFocused} />
      </Animated.View>
      <View>
        <Text variant={isFocused ? 'bodyStrong' : 'body'} color={isFocused ? colors.ink : colors.inkSoft}>
          {label}
        </Text>
        <Underline color={colors.primary} width={56} on={on} />
      </View>
    </Pressable>
  );
}

/** A pen stroke under the selected tab; it draws itself out from the middle. */
function Underline({ color, width, on }: { color: string; width: number; on: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.get() * 1.5),
    transform: [{ scaleX: Math.max(0.001, on.get()) }],
  }));
  return (
    <Animated.View style={[{ width, height: 6 }, style]} pointerEvents="none">
      <Svg width={width} height={6} viewBox="0 0 40 6" preserveAspectRatio="none">
        <Path d="M 2 3.5 Q 10 1, 20 3.2 T 38 2.6" stroke={color} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

/** Phone navigation: a drawn bar floating over the lagoon, with Baby raised in the middle. */
export function FloatingTabBar({ children, style: _style, ...rest }: TabListProps & { children?: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View {...rest} style={[styles.barHost, { bottom: Math.max(insets.bottom, spacing.md) }]} pointerEvents="box-none">
      <DrawnBox seed="tabbar" fill={colors.card} radius={radii.xl} shadow strokeWidth={2.2} style={styles.bar}>
        {children}
      </DrawnBox>
    </View>
  );
}

/** Tablet and desktop navigation down the left side. */
export function Sidebar({ children, style: _style, ...rest }: TabListProps & { children?: ReactNode }) {
  const { colors } = useTheme();
  const { isAnonymous } = useAuth();
  return (
    <View
      {...rest}
      style={[
        styles.sidebar,
        { backgroundColor: Platform.OS === 'web' ? `${colors.paper}D9` : colors.paper, borderRightColor: colors.paperDeep },
      ]}>
      <ScrollView contentContainerStyle={styles.sideScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <IslandEmblem size={46} />
          <Text variant="heading">BabyByDay</Text>
        </View>
        <View style={styles.sideNav}>{children}</View>
        <View style={styles.sideSpacer} />
        <Pressable
          onPress={() => {
            haptics.tap();
            router.push('/settings');
          }}
          accessibilityRole="button"
          accessibilityLabel="Settings and your data"
          style={styles.sideButton}>
          <Icon name="person" size={28} />
          <View style={styles.flex}>
            <Text variant="body">You & settings</Text>
            {isAnonymous ? (
              <Text variant="caption" tone="soft">
                Saved on this device only
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Text variant="caption" tone="faint" style={styles.promise}>
          No ads. No pop-ups. Your data stays yours.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  barHost: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.md },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 480,
    height: layout.tabBarHeight,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.xs,
  },
  barButton: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 1, height: '100%', paddingTop: spacing.sm },
  barLabel: { fontSize: 11.5, lineHeight: 15 },
  centerHost: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2, paddingBottom: 7 },
  center: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginTop: -30 },
  sidebar: { width: layout.sidebarWidth, borderRightWidth: 2 },
  sideScroll: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xl, gap: spacing.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, marginBottom: spacing.md },
  sideNav: { gap: spacing.xs },
  sideButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.sm },
  sideSpacer: { flex: 1 },
  promise: { paddingHorizontal: spacing.sm },
});
