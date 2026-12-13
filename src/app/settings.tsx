import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon, type IconName } from '@/components/Icon';
import { InlineNotice } from '@/components/InlineNotice';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { DrawnBox } from '@/components/drawn/DrawnBox';
import { deleteAccount, linkEmail, signOut, useAuth } from '@/features/auth/AuthProvider';
import { clearChecklist } from '@/features/content/checklist';
import { HAND_TONE_SWATCH, HAND_TONES, setHandTone, useHandTone, type HandTone } from '@/features/preferences/handTone';
import { useActivePregnancy, useUpdatePregnancy, type Region, type Units } from '@/features/pregnancy/api';
import { clearFamily } from '@/features/predict/family';
import { DATING_METHODS, type DatingMethod } from '@/features/pregnancy/dating';
import { DateStep, datingResult, type DatingDraft } from '@/features/setup/DatingSteps';
import { formatDay } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { haptics } from '@/lib/haptics';
import { useToday } from '@/lib/useToday';
import { enterFade, enterPop, exitFade, glide, spacing, useTheme } from '@/theme';

const METHOD_LABEL: Record<DatingMethod, string> = {
  due_date: 'Due date',
  lmp: 'Last period',
  conception: 'Conception',
  ivf_day3: 'IVF day 3',
  ivf_day5: 'IVF day 5',
};

export default function Settings() {
  const { data: pregnancy } = useActivePregnancy();
  const update = useUpdatePregnancy();
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState<string | null>(null);
  if (!pregnancy) return null;

  const save = (patch: Parameters<typeof update.mutate>[0]['patch']) => {
    setError(null);
    update.mutate(
      { id: pregnancy.id, patch },
      {
        onSuccess: () => setSaved((n) => n + 1),
        onError: (e) => setError(friendlyError(e)),
      },
    );
  };

  return (
    <Screen maxWidth={640}>
      <Reveal index={0}>
        <PageHeader back title="You & settings" right={<SavedTick token={saved} />} />
      </Reveal>
      {error ? (
        <Animated.View entering={enterFade()} layout={glide}>
          <InlineNotice tone="error" message={error} />
        </Animated.View>
      ) : null}

      <Reveal index={1}>
        <Section icon="baby" title="Your baby">
          <NicknameField value={pregnancy.nickname ?? ''} onSave={(nickname) => save({ nickname: nickname.trim() || null })} />
          <DatesEditor
            method={pregnancy.dating_method as DatingMethod}
            date={pregnancy.dating_date}
            cycleLength={pregnancy.cycle_length}
            dueDate={pregnancy.due_date}
            busy={update.isPending}
            onSave={(draft, dueDate) =>
              save({
                dating_method: draft.method ?? undefined,
                dating_date: draft.date ?? undefined,
                cycle_length: draft.method === 'lmp' ? draft.cycleLength : 28,
                due_date: dueDate,
              })
            }
          />
        </Section>
      </Reveal>

      <Reveal index={2}>
        <Section icon="globe" title="Guidance and units">
          <Text variant="smallStrong">Follow guidance from</Text>
          <View style={styles.chips}>
            {(
              [
                ['us', 'United States'],
                ['uk', 'United Kingdom'],
                ['other', 'Somewhere else'],
              ] as [Region, string][]
            ).map(([value, label]) => (
              <Chip key={value} label={label} selected={pregnancy.region === value} onPress={() => save({ region: value })} />
            ))}
          </View>
          <Text variant="smallStrong">Show sizes in</Text>
          <View style={styles.chips}>
            {(
              [
                ['metric', 'Centimeters and grams'],
                ['imperial', 'Inches and pounds'],
              ] as [Units, string][]
            ).map(([value, label]) => (
              <Chip key={value} label={label} selected={pregnancy.units === value} onPress={() => save({ units: value })} />
            ))}
          </View>
        </Section>
      </Reveal>

      <Reveal index={3}>
        <Section icon="person" title="Skin tone in the pictures">
          <Text variant="body">Pick the skin tone for the hand in each week’s picture. As the baby grows, the baby drawings take it on too.</Text>
          <HandTones />
        </Section>
      </Reveal>

      <Reveal index={4}>
        <KeepMyData />
      </Reveal>

      <Reveal index={5}>
        <PregnancyEnded onChoose={(status) => save({ status })} />
      </Reveal>

      <Reveal index={5}>
        <Section icon="shield" title="Privacy and sources">
          <Text variant="body">How we look after your details, and where every health fact comes from.</Text>
          <View style={styles.buttons}>
            <Button title="Privacy" variant="secondary" size="sm" onPress={() => router.push('/privacy')} />
            <Button title="Sources and reviews" variant="secondary" size="sm" onPress={() => router.push('/sources')} />
          </View>
        </Section>
      </Reveal>

      <Reveal index={6}>
        <DeleteEverything />
      </Reveal>

      <Reveal index={6}>
        <Text variant="caption" tone="faint" align="center">
          BabyByDay has no ads, no trackers and no pop-ups. Your details are only used to run the app.
        </Text>
      </Reveal>
    </Screen>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <Card seed={`section-${title}`} tone="card">
      <View style={styles.sectionHead}>
        <Icon name={icon} size={30} />
        <Text variant="heading">{title}</Text>
      </View>
      <Animated.View layout={glide} style={styles.sectionBody}>
        {children}
      </Animated.View>
    </Card>
  );
}

/**
 * A "Saved" tick that pops in next to the title after each change and leaves
 * after a moment. Inline, never a toast; it shows even with reduced motion.
 */
function SavedTick({ token }: { token: number }) {
  const [hiddenFor, setHiddenFor] = useState(0);
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => setHiddenFor(token), 1800);
    return () => clearTimeout(timer);
  }, [token]);
  const visible = token > 0 && hiddenFor !== token;
  return (
    <View style={styles.saved} accessibilityLiveRegion="polite">
      {visible ? (
        <Animated.View key={token} entering={enterPop()} exiting={exitFade} style={styles.savedRow}>
          <Icon name="check" size={20} />
          <Text variant="smallStrong">Saved</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const TONE_LABEL: Record<HandTone, string> = { light: 'Light', medium: 'Medium', tan: 'Tan', deep: 'Deep' };

/** Four drawn swatches; the chosen one gets a thicker ring and a check. */
function HandTones() {
  const tone = useHandTone();
  const { colors } = useTheme();
  return (
    <View style={styles.tones} accessibilityRole="radiogroup">
      {HAND_TONES.map((t) => (
        <Pressable
          key={t}
          onPress={() => setHandTone(t)}
          accessibilityRole="radio"
          accessibilityLabel={`${TONE_LABEL[t]} skin tone`}
          accessibilityState={{ selected: tone === t, checked: tone === t }}
          style={styles.tone}>
          <DrawnBox seed={`tone-${t}`} fill={HAND_TONE_SWATCH[t]} radius={999} strokeWidth={tone === t ? 3 : 1.8} shadow style={styles.swatch}>
            {tone === t ? (
              <Animated.View entering={enterPop()}>
                <Icon name="check" size={22} color={t === 'deep' || t === 'tan' ? '#FFFFFF' : colors.ink} wash={false} />
              </Animated.View>
            ) : null}
          </DrawnBox>
          <Text variant="caption" tone={tone === t ? 'default' : 'soft'}>
            {TONE_LABEL[t]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function NicknameField({ value, onSave }: { value: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const dirty = draft.trim() !== value.trim();
  return (
    <View style={styles.fieldRow}>
      <View style={styles.flex}>
        <TextField label="Nickname" placeholder="Baby" value={draft} onChangeText={setDraft} maxLength={40} onSubmitEditing={() => dirty && onSave(draft)} />
      </View>
      {dirty ? (
        <Animated.View entering={enterPop()}>
          <Button title="Save" size="sm" onPress={() => onSave(draft)} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function DatesEditor({
  method,
  date,
  cycleLength,
  dueDate,
  busy,
  onSave,
}: {
  method: DatingMethod;
  date: string;
  cycleLength: number;
  dueDate: string;
  busy: boolean;
  onSave: (draft: DatingDraft, dueDate: string) => void;
}) {
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DatingDraft>({ method, ivf: false, date, cycleLength, customCycle: cycleLength !== 28 });
  const result = datingResult(draft, today);

  if (!open) {
    return (
      <View style={styles.fieldRow}>
        <View style={styles.flex}>
          <Text variant="smallStrong">Due date</Text>
          <Text variant="body">{formatDay(dueDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</Text>
          <Text variant="caption" tone="soft">
            Worked out from: {METHOD_LABEL[method].toLowerCase()}
          </Text>
        </View>
        <Button title="Change" size="sm" variant="secondary" onPress={() => setOpen(true)} />
      </View>
    );
  }

  return (
    <Animated.View entering={enterFade()} layout={glide} style={styles.sectionBody}>
      <Text variant="smallStrong">Work it out from</Text>
      <View style={styles.chips}>
        {DATING_METHODS.map((m) => (
          <Chip key={m} label={METHOD_LABEL[m]} selected={draft.method === m} onPress={() => setDraft({ ...draft, method: m, date: (draft.method === 'due_date') === (m === 'due_date') ? draft.date : null })} />
        ))}
      </View>
      <DateStep draft={draft} onChange={setDraft} today={today} />
      <View style={styles.buttons}>
        <Button title="Cancel" variant="secondary" size="sm" onPress={() => setOpen(false)} />
        <Button
          title="Save dates"
          size="sm"
          disabled={!result.dueDate}
          loading={busy}
          onPress={() => {
            if (!result.dueDate) return;
            onSave(draft, result.dueDate);
            setOpen(false);
          }}
        />
      </View>
    </Animated.View>
  );
}

function KeepMyData() {
  const { colors } = useTheme();
  const { user, isAnonymous } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const pending = user?.new_email ?? null;

  async function send() {
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('That email address doesn’t look right.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await linkEmail(address);
      setSentTo(address);
      haptics.success();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  if (!isAnonymous) {
    return (
      <Section icon="lock" title="Your data is saved">
        <Text variant="body">
          Saved to <Text variant="bodyStrong">{user?.email}</Text>. Sign in with this email on any device to see the same details.
        </Text>
        {confirmSignOut ? (
          <Animated.View entering={enterFade()} layout={glide} style={styles.sectionBody}>
            <Text variant="small">Sign out of this device? Your details stay saved to your email.</Text>
            <View style={styles.buttons}>
              <Button title="Stay signed in" variant="secondary" size="sm" onPress={() => setConfirmSignOut(false)} />
              <Button title="Sign out" size="sm" onPress={() => void signOut()} />
            </View>
          </Animated.View>
        ) : (
          <Button title="Sign out of this device" variant="secondary" size="sm" onPress={() => setConfirmSignOut(true)} />
        )}
      </Section>
    );
  }

  const waitingFor = sentTo ?? pending;
  return (
    <Section icon="lock" title="Keep my data">
      <Text variant="body">
        Right now your details live only in this browser. Add your email and we’ll keep them safe, so you can open them on any
        device. No password, no newsletters.
      </Text>
      {waitingFor ? (
        <Animated.View entering={enterFade()} layout={glide} style={styles.sectionBody}>
          <InlineNotice
            tone="success"
            icon="mail"
            title="Check your inbox"
            message={`We sent a link to ${waitingFor}. Tap it (on any device) to finish. It can take a minute, so peek in spam too.`}
          />
          <Button title="Use a different email" variant="ghost" size="sm" onPress={() => setSentTo(null)} />
        </Animated.View>
      ) : null}
      {!sentTo ? (
        <Animated.View layout={glide} style={styles.sectionBody}>
          <TextField
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            error={error}
            onSubmitEditing={send}
          />
          <Button title="Email me a link" icon={<Icon name="mail" size={22} wash={false} color={colors.primaryInk} />} loading={busy} onPress={send} />
        </Animated.View>
      ) : null}
    </Section>
  );
}

/**
 * Gently ends the pregnancy in the app: no more baby content, with support (after a loss) or
 * congratulations (after a birth) in its place. Confirmed in place, never in a pop-up.
 */
function PregnancyEnded({ onChoose }: { onChoose: (status: 'born' | 'loss') => void }) {
  const [choice, setChoice] = useState<'born' | 'loss' | null>(null);
  return (
    <Section icon="heart" title="If your pregnancy has ended">
      <Text variant="body">
        Whether your baby has arrived or you’ve had a loss, you can stop the week-by-week content here. Nothing is deleted unless you choose to.
      </Text>
      {choice ? (
        <Animated.View entering={enterFade()} layout={glide} style={styles.sectionBody}>
          <Text variant="bodyStrong">
            {choice === 'born' ? 'Mark your baby as born and stop the pregnancy content?' : 'We’re so sorry. Stop all pregnancy content now?'}
          </Text>
          <View style={styles.buttons}>
            <Button title="Not now" variant="secondary" size="sm" onPress={() => setChoice(null)} />
            <Button title={choice === 'born' ? 'Yes, our baby is here' : 'Yes, stop it'} size="sm" onPress={() => onChoose(choice)} />
          </View>
        </Animated.View>
      ) : (
        <View style={styles.buttons}>
          <Button title="Our baby has arrived" variant="secondary" size="sm" onPress={() => setChoice('born')} />
          <Button title="We had a loss" variant="secondary" size="sm" onPress={() => setChoice('loss')} />
        </View>
      )}
    </Section>
  );
}

function DeleteEverything() {
  const { colors } = useTheme();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await Promise.all([clearFamily(), clearChecklist()]);
      await deleteAccount();
    } catch (e) {
      setError(friendlyError(e));
      setBusy(false);
    }
  }

  return (
    <Section icon="trash" title="Delete everything">
      <Text variant="body">Removes your baby’s details and your account from BabyByDay for good. No questions asked.</Text>
      {confirming ? (
        <Animated.View entering={enterFade()} layout={glide} style={styles.sectionBody}>
          <Text variant="bodyStrong" color={colors.danger}>
            This can’t be undone. Delete everything now?
          </Text>
          {error ? <InlineNotice tone="error" message={error} /> : null}
          <View style={styles.buttons}>
            <Button title="Keep it" variant="secondary" size="sm" onPress={() => setConfirming(false)} />
            <Button title="Delete everything" variant="danger" size="sm" loading={busy} onPress={remove} />
          </View>
        </Animated.View>
      ) : (
        <Button title="Delete everything…" variant="secondary" size="sm" onPress={() => setConfirming(true)} />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionBody: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fieldRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  saved: { minWidth: 80, alignItems: 'flex-end', paddingTop: spacing.sm },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  tone: { alignItems: 'center', gap: spacing.xs },
  swatch: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
});
