import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { ChoiceCard } from '@/components/ChoiceCard';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import { InlineNotice } from '@/components/InlineNotice';
import { IslandScene } from '@/components/IslandScene';
import { Reveal } from '@/components/motion/Reveal';
import { StepDots } from '@/components/motion/StepDots';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { AfterPregnancy } from '@/features/pregnancy/AfterPregnancy';
import { startAnonymousSession, useAuth } from '@/features/auth/AuthProvider';
import { createPregnancy, defaultUnits, guessRegion, useLatestEnded, type Region, type Role, type Units } from '@/features/pregnancy/api';
import { DateStep, MethodStep, dateQuestion, datingResult, emptyDating, type DatingDraft } from '@/features/setup/DatingSteps';
import { friendlyError } from '@/lib/errors';
import { haptics } from '@/lib/haptics';
import { useToday } from '@/lib/useToday';
import { spacing, stepEnter, useCalmMotion } from '@/theme';

/** After a birth or a loss, a gentle page comes first; setup is one tap away when you're ready. */
export default function Welcome() {
  const { session } = useAuth();
  const ended = useLatestEnded();
  const [startOver, setStartOver] = useState(false);
  if (session && ended.data && !startOver) return <AfterPregnancy pregnancy={ended.data} onStartAgain={() => setStartOver(true)} />;
  return <WelcomeSetup />;
}

const NAME_IDEAS = ['Little Mango', 'Coconut', 'Peanut', 'Sprout', 'Bean', 'Kiwi'];
const ROLES: { label: string; value: Role | 'none' }[] = [
  { label: 'Mom-to-be', value: 'mom' },
  { label: 'Partner', value: 'partner' },
  { label: 'Family or friend', value: 'family' },
  { label: 'Rather not say', value: 'none' },
];
const STEPS = 4;

function WelcomeSetup() {
  const today = useToday();
  const { session, isAnonymous, notice, clearNotice } = useAuth();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [dating, setDating] = useState<DatingDraft>(emptyDating);
  const [nickname, setNickname] = useState('');
  const [role, setRole] = useState<Role | 'none' | null>(null);
  const [region, setRegion] = useState<Region>(guessRegion);
  const [units, setUnits] = useState<Units>(() => defaultUnits(guessRegion()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setError(null);
  };

  // Android's back button walks back through the steps first.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      go(step - 1);
      return true;
    });
    return () => sub.remove();
  });

  const { dueDate } = datingResult(dating, today);

  async function finish() {
    if (!dating.method || !dating.date || !dueDate) return;
    setSaving(true);
    setError(null);
    try {
      const user = await startAnonymousSession();
      await createPregnancy(user.id, {
        nickname: nickname.trim() || null,
        dating_method: dating.method,
        dating_date: dating.date,
        cycle_length: dating.method === 'lmp' ? dating.cycleLength : 28,
        due_date: dueDate,
        region,
        units,
        role: role === 'none' ? null : role,
      });
      haptics.success();
      // The layout switches to Today by itself once the pregnancy is saved.
    } catch (e) {
      setError(friendlyError(e));
      haptics.error();
      setSaving(false);
    }
  }

  const footer =
    step === 0 ? (
      <View style={styles.footer}>
        <Button title="Let’s begin" size="lg" fullWidth onPress={() => go(1)} />
        {!session || isAnonymous ? (
          <Button title="I’ve saved my data before · Sign in" variant="ghost" size="sm" style={styles.center} onPress={() => router.push('/sign-in')} />
        ) : null}
      </View>
    ) : step === 1 ? (
      <Button title="Next" size="lg" fullWidth disabled={!dating.method} onPress={() => go(2)} />
    ) : step === 2 ? (
      <Button title="Looks right" size="lg" fullWidth disabled={!dueDate} onPress={() => go(3)} />
    ) : step === 3 ? (
      <View style={styles.footerRow}>
        <Button title="Skip" variant="secondary" size="lg" onPress={() => go(4)} />
        <Button title="Next" size="lg" style={styles.flex} fullWidth onPress={() => go(4)} />
      </View>
    ) : (
      <Button title={saving ? 'Setting up…' : 'Start'} size="lg" fullWidth loading={saving} onPress={finish} />
    );

  return (
    <Screen footer={footer} maxWidth={560}>
      {step > 0 ? (
        <View style={styles.topBar}>
          <IconButton icon="back" accessibilityLabel="Back" onPress={() => go(step - 1)} />
          <StepDots count={STEPS} current={step - 1} />
          <View style={styles.topSpacer} />
        </View>
      ) : null}

      <Animated.View key={step} entering={stepEnter(direction)} style={styles.stack}>
        {step === 0 ? (
          <WelcomeStep notice={notice} onDismissNotice={clearNotice} />
        ) : step === 1 ? (
          <>
            <StepTitle title="How do you know your dates?" hint="Pick whichever you have. You can change it any time." />
            <MethodStep draft={dating} onChange={setDating} onDone={() => go(2)} />
          </>
        ) : step === 2 && dating.method ? (
          <>
            <StepTitle title={dateQuestion(dating.method).title} hint={dateQuestion(dating.method).hint} />
            <DateStep draft={dating} onChange={setDating} today={today} />
          </>
        ) : step === 3 ? (
          <>
            <StepTitle title="What should we call your little one?" hint="A nickname for now is perfect. You can skip this." />
            <Reveal index={1}>
              <TextField
                label="Nickname"
                placeholder="Baby"
                value={nickname}
                onChangeText={setNickname}
                maxLength={40}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => go(4)}
              />
            </Reveal>
            <Reveal index={2} style={styles.chips}>
              {NAME_IDEAS.map((idea) => (
                <Chip key={idea} label={idea} selected={nickname === idea} onPress={() => setNickname(nickname === idea ? '' : idea)} />
              ))}
            </Reveal>
            <Reveal index={3}>
              <Text variant="subheading">And you are…</Text>
            </Reveal>
            <Reveal index={4} style={styles.chips}>
              {ROLES.map((option) => (
                <Chip key={option.label} label={option.label} selected={role === option.value} onPress={() => setRole(option.value)} />
              ))}
            </Reveal>
          </>
        ) : (
          <>
            <StepTitle title="Whose guidance should we follow?" hint="Advice differs a little between countries. You can change this later." />
            <Reveal index={1}>
              <ChoiceCard
                icon="flag"
                title="United States"
                description="CDC, ACOG and FDA guidance."
                selected={region === 'us'}
                onPress={() => {
                  setRegion('us');
                  setUnits('imperial');
                }}
              />
            </Reveal>
            <Reveal index={2}>
              <ChoiceCard
                icon="shield"
                title="United Kingdom"
                description="NHS guidance."
                selected={region === 'uk'}
                onPress={() => {
                  setRegion('uk');
                  setUnits('metric');
                }}
              />
            </Reveal>
            <Reveal index={3}>
              <ChoiceCard
                icon="globe"
                title="Somewhere else"
                description="World Health Organization guidance, with US and UK notes."
                selected={region === 'other'}
                onPress={() => {
                  setRegion('other');
                  setUnits('metric');
                }}
              />
            </Reveal>
            <Reveal index={4}>
              <Text variant="subheading">Sizes in</Text>
            </Reveal>
            <Reveal index={5} style={styles.chips}>
              <Chip label="Centimeters and grams" selected={units === 'metric'} onPress={() => setUnits('metric')} />
              <Chip label="Inches and pounds" selected={units === 'imperial'} onPress={() => setUnits('imperial')} />
            </Reveal>
            {error ? (
              <Reveal index={0}>
                <InlineNotice tone="error" message={error} />
              </Reveal>
            ) : null}
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

function StepTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <Reveal index={0} style={styles.title}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="soft">
        {hint}
      </Text>
    </Reveal>
  );
}

function WelcomeStep({ notice, onDismissNotice }: { notice: string | null; onDismissNotice: () => void }) {
  const reduceMotion = useCalmMotion();
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    float.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      ),
    );
  }, [float, reduceMotion]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -float.get() * 8 }, { rotate: `${(float.get() - 0.5) * 1.6}deg` }],
  }));

  return (
    <>
      <Reveal index={0} style={styles.hero}>
        <Animated.View style={floatStyle}>
          <IslandScene width={300} />
        </Animated.View>
      </Reveal>
      <Reveal index={1} style={styles.title}>
        <Text variant="hero" align="center" accessibilityRole="header">
          Let’s meet your baby
        </Text>
        <Text variant="body" tone="soft" align="center">
          A calm, week-by-week companion with a fruit for every week, a hand-drawn baby for every day, and no sign-up,
          ads or pop-ups.
        </Text>
      </Reveal>
      {notice ? (
        <Reveal index={2}>
          <InlineNotice
            title={notice === 'link-expired' ? 'That link has expired' : 'You’ve been signed out'}
            message={
              notice === 'link-expired'
                ? 'Email links work once and only for a short time. Ask for a new one from “Sign in”.'
                : 'Sign in with your email to open your saved details again.'
            }
          />
          <Button title="OK" variant="ghost" size="sm" onPress={onDismissNotice} />
        </Reveal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: spacing.lg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topSpacer: { width: 44 },
  title: { gap: spacing.xs },
  hero: { alignItems: 'center', paddingTop: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { gap: spacing.sm },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  center: { alignSelf: 'center' },
});
