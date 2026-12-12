import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { layout, spacing, timings, useIsWide, useScreenBackground } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
  /** Leave room for the floating tab bar on phones. */
  tabBar?: boolean;
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  /** Pinned under the content, e.g. a Next button. */
  footer?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
};

/**
 * A page: safe-area padding, a centered column, and room for the tab bar.
 * Each time the page comes into view it settles in with a soft fade and rise.
 */
export function Screen({
  children,
  scroll = true,
  tabBar = false,
  maxWidth = layout.maxContentWidth,
  contentStyle,
  footer,
  scrollRef,
}: ScreenProps) {
  const background = useScreenBackground();
  const insets = useSafeAreaInsets();
  const isWide = useIsWide();
  const bottom = tabBar && !isWide ? layout.tabBarHeight + insets.bottom + 48 : insets.bottom + spacing.xxl;
  const focused = useIsFocused();
  const settle = useSharedValue(0);

  useEffect(() => {
    if (!focused) return;
    settle.set(0);
    settle.set(withTiming(1, timings.calm));
  }, [focused, settle]);

  const settleStyle = useAnimatedStyle(() => ({
    opacity: 0.2 + 0.8 * settle.get(),
    transform: [{ translateY: (1 - settle.get()) * 14 }],
  }));

  const content: StyleProp<ViewStyle> = [
    styles.content,
    {
      paddingTop: insets.top + (isWide ? spacing.xxxl : spacing.lg),
      paddingBottom: footer ? spacing.lg : bottom,
      paddingHorizontal: isWide ? spacing.xxxl : spacing.lg,
      maxWidth,
    },
    contentStyle,
  ];

  return (
    <View style={[styles.root, { backgroundColor: background }]}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[styles.root, settleStyle]}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.root, content]}>{children}</View>
        )}
        </Animated.View>
        {footer ? (
          <Footer paddingHorizontal={isWide ? spacing.xxxl : spacing.lg} maxWidth={maxWidth}>
            {footer}
          </Footer>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Pinned under the content; on phone browsers it rides above the on-screen keyboard. */
function Footer({ children, paddingHorizontal, maxWidth }: { children: ReactNode; paddingHorizontal: number; maxWidth: number }) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  return (
    <View
      style={[
        styles.footer,
        { paddingBottom: keyboard ? keyboard + spacing.sm : insets.bottom + spacing.lg, paddingHorizontal, maxWidth },
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', gap: spacing.xl },
  footer: { width: '100%', alignSelf: 'center', paddingTop: spacing.sm },
});
