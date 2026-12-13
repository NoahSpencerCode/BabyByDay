import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { ShantellSans_700Bold, ShantellSans_800ExtraBold } from '@expo-google-fonts/shantell-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  ReducedMotionConfig,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IslandBackground } from '@/components/island/IslandBackground';
import { IslandEmblem } from '@/components/IslandEmblem';
import { Text } from '@/components/Text';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useActivePregnancy } from '@/features/pregnancy/api';
import { missingEnv } from '@/lib/env';
import { friendlyError } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { enterFade, motionForcedOff, palette, spacing, useCalmMotion, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ShantellSans_700Bold,
    ShantellSans_800ExtraBold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, initializing, offline, retry } = useAuth();
  const pregnancy = useActivePregnancy();
  const theme = useTheme();
  const [booted, setBooted] = useState(false);

  // Until the first answer, keep the splash (native) or a quiet boot screen (web) up, so
  // someone with a saved pregnancy never sees setup flash by.
  const knownAtBoot = !session || pregnancy.isSuccess;
  if (!booted && fontsReady && !initializing && knownAtBoot) setBooted(true);

  useEffect(() => {
    if (booted || (fontsReady && !initializing && (offline || pregnancy.isError))) void SplashScreen.hideAsync();
  }, [booted, fontsReady, initializing, offline, pregnancy.isError]);

  const screenBackground = Platform.OS === 'web' ? 'transparent' : theme.colors.paper;
  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, primary: theme.colors.primary, background: screenBackground, card: theme.colors.card, text: theme.colors.ink, border: theme.colors.paperDeep },
  };

  let content;
  if (missingEnv.length > 0) {
    content = <Problem title="Almost ready" message={`BabyByDay is missing its settings: ${missingEnv.join(', ')}.`} />;
  } else if (offline) {
    content = (
      <Problem
        title="You’re offline"
        message="BabyByDay needs a connection to open your details. They’re safe, and this tries again by itself once you’re back online."
        action={<Button title="Try again" onPress={retry} />}
      />
    );
  } else if (!booted && fontsReady && !initializing && session && pregnancy.isError) {
    content = (
      <Problem
        title="Couldn’t open your details"
        message={friendlyError(pregnancy.error)}
        action={<Button title="Try again" onPress={() => void pregnancy.refetch()} />}
      />
    );
  } else if (!booted) {
    content = Platform.OS === 'web' && fontsReady ? <BootScreen /> : null;
  } else {
    const hasPregnancy = Boolean(session && pregnancy.data);
    content = (
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: screenBackground } }}>
        <Stack.Protected guard={hasPregnancy} redirectTo="/welcome">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="fruits" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="predictor/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="parents" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
        <Stack.Protected guard={!hasPregnancy} redirectTo="/">
          <Stack.Screen name="welcome" />
          <Stack.Screen name="sign-in" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
        <Stack.Screen name="confirm" />
        <Stack.Screen name="guide/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="sources" options={{ animation: 'slide_from_right' }} />
      </Stack>
    );
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {motionForcedOff ? <ReducedMotionConfig mode={ReduceMotion.Always} /> : null}
      <View style={[styles.root, { backgroundColor: theme.colors.paper }]}>
        <IslandBackground />
        {content}
      </View>
    </ThemeProvider>
  );
}

/** While the session and details load on the web: the island mark bobbing gently. */
function BootScreen() {
  const reduceMotion = useCalmMotion();
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    bob.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      ),
    );
  }, [bob, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -bob.get() * 8 }, { rotate: `${(bob.get() - 0.5) * 6}deg` }] }));

  return (
    <View style={styles.center}>
      <Animated.View entering={enterFade(500, 500)} style={styles.boot}>
        <Animated.View style={style}>
          <IslandEmblem size={84} />
        </Animated.View>
        <ActivityIndicator color={palette.lagoonDeep} />
      </Animated.View>
    </View>
  );
}

function Problem({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <View style={styles.center}>
      <Animated.View entering={enterFade()} style={styles.problem}>
        <Card seed="problem" tone="card" tilt={-0.8}>
          <IslandEmblem size={56} />
          <Text variant="heading">{title}</Text>
          <Text variant="body" tone="soft">
            {message}
          </Text>
          {action}
        </Card>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  boot: { alignItems: 'center', gap: spacing.lg },
  problem: { width: '100%', maxWidth: 420 },
});
