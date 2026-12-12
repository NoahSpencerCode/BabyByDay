import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Card } from '@/components/Card';
import { ChoiceCard } from '@/components/ChoiceCard';
import { Chip } from '@/components/Chip';
import { DrawnCalendar } from '@/components/DrawnCalendar';
import { IconButton } from '@/components/IconButton';
import { InlineNotice } from '@/components/InlineNotice';
import { Reveal } from '@/components/motion/Reveal';
import { Text } from '@/components/Text';
import {
  DEFAULT_CYCLE_LENGTH,
  MAX_CYCLE_LENGTH,
  MIN_CYCLE_LENGTH,
  dueDateFrom,
  formatGestationalAge,
  pregnancyClock,
  validateDatingInput,
  type DatingMethod,
} from '@/features/pregnancy/dating';
import { FruitArt } from '@/features/sizes/FruitArt';
import { babySize, withArticle } from '@/features/sizes/sizes';
import { addDays, formatDay, type ISODate } from '@/lib/dates';
import { enterFade, glide, spacing } from '@/theme';

export type DatingDraft = {
  method: DatingMethod | null;
  /** The IVF card is chosen but not yet day 3 or day 5. */
  ivf: boolean;
  date: ISODate | null;
  cycleLength: number;
  /** The "my cycle isn't 28 days" row is open. */
  customCycle: boolean;
};

export const emptyDating: DatingDraft = { method: null, ivf: false, date: null, cycleLength: DEFAULT_CYCLE_LENGTH, customCycle: false };

const isIvf = (method: DatingMethod | null) => method === 'ivf_day3' || method === 'ivf_day5';

/** Step: how do you know your dates? Picking a card moves on by itself. */
export function MethodStep({
  draft,
  onChange,
  onDone,
}: {
  draft: DatingDraft;
  onChange: (next: DatingDraft) => void;
  onDone: () => void;
}) {
  const pick = (method: DatingMethod) => {
    // Keep a picked date only if it still makes sense for the new method.
    const keepDate = draft.method && (draft.method === 'due_date') === (method === 'due_date');
    onChange({ ...draft, method, ivf: false, date: keepDate ? draft.date : null });
    setTimeout(onDone, 380);
  };

  return (
    <View style={styles.stack}>
      <Reveal index={1}>
        <ChoiceCard
          icon="flag"
          title="I know my due date"
          description="From your doctor, midwife or a scan."
          selected={draft.method === 'due_date'}
          onPress={() => pick('due_date')}
        />
      </Reveal>
      <Reveal index={2}>
        <ChoiceCard
          icon="drop"
          title="First day of my last period"
          description="We’ll work it out from your cycle."
          selected={draft.method === 'lmp'}
          onPress={() => pick('lmp')}
        />
      </Reveal>
      <Reveal index={3}>
        <ChoiceCard
          icon="heart"
          title="The day we conceived"
          description="If you know it, or your best guess."
          selected={draft.method === 'conception'}
          onPress={() => pick('conception')}
        />
      </Reveal>
      <Reveal index={4}>
        <ChoiceCard
          icon="flask"
          title="IVF transfer date"
          description="For a day 3 or day 5 embryo transfer."
          selected={draft.ivf || isIvf(draft.method)}
          onPress={() => onChange({ ...draft, ivf: true, method: isIvf(draft.method) ? draft.method : null })}>
          <View style={styles.chips}>
            <Chip label="Day 3 transfer" selected={draft.method === 'ivf_day3'} onPress={() => pick('ivf_day3')} />
            <Chip label="Day 5 transfer" selected={draft.method === 'ivf_day5'} onPress={() => pick('ivf_day5')} />
          </View>
        </ChoiceCard>
      </Reveal>
    </View>
  );
}

const DATE_QUESTION: Record<DatingMethod, { title: string; hint: string }> = {
  due_date: { title: 'When is your due date?', hint: 'The date from your doctor, midwife or scan.' },
  lmp: { title: 'When did your last period start?', hint: 'The first day of bleeding. Your best guess is fine.' },
  conception: { title: 'When did you conceive?', hint: 'Your best guess is fine; you can change it later.' },
  ivf_day3: { title: 'When was your transfer?', hint: 'The day your day 3 embryo was transferred.' },
  ivf_day5: { title: 'When was your transfer?', hint: 'The day your day 5 embryo was transferred.' },
};

export function dateQuestion(method: DatingMethod) {
  return DATE_QUESTION[method];
}

/** The due date and any problem with what was picked. */
export function datingResult(draft: DatingDraft, today: ISODate): { dueDate: ISODate | null; error: string | null } {
  if (!draft.method || !draft.date) return { dueDate: null, error: null };
  const error = validateDatingInput(draft.method, draft.date, today, draft.cycleLength);
  return { dueDate: error ? null : dueDateFrom(draft.method, draft.date, draft.cycleLength), error };
}

/** Step: pick the date on a drawn calendar; the answer appears straight away underneath. */
export function DateStep({ draft, onChange, today }: { draft: DatingDraft; onChange: (next: DatingDraft) => void; today: ISODate }) {
  if (!draft.method) return null;
  const isDue = draft.method === 'due_date';
  // A due date can be up to 4 weeks past or 44 weeks ahead; the others are in the last 44 weeks.
  const min = isDue ? addDays(today, -28) : addDays(today, -44 * 7);
  const max = isDue ? addDays(today, 44 * 7) : today;
  const { dueDate, error } = datingResult(draft, today);

  return (
    <View style={styles.stack}>
      <Reveal index={1}>
        <DrawnCalendar value={draft.date} onChange={(date) => onChange({ ...draft, date })} min={min} max={max} today={today} />
      </Reveal>

      {draft.method === 'lmp' ? (
        <Reveal index={2}>
          {draft.customCycle ? (
            <Animated.View entering={enterFade()} layout={glide}>
              <Card seed="cycle" tone="paper" padding={spacing.md}>
                <View style={styles.cycleRow}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">My cycle is usually</Text>
                    <Text variant="caption" tone="soft">
                      From the start of one period to the start of the next.
                    </Text>
                  </View>
                  <IconButton
                    icon="minus"
                    size={38}
                    accessibilityLabel="Shorter cycle"
                    disabled={draft.cycleLength <= MIN_CYCLE_LENGTH}
                    onPress={() => onChange({ ...draft, cycleLength: draft.cycleLength - 1 })}
                  />
                  <Text variant="heading" style={styles.cycleValue} accessibilityLiveRegion="polite">
                    {draft.cycleLength}
                  </Text>
                  <IconButton
                    icon="plus"
                    size={38}
                    accessibilityLabel="Longer cycle"
                    disabled={draft.cycleLength >= MAX_CYCLE_LENGTH}
                    onPress={() => onChange({ ...draft, cycleLength: draft.cycleLength + 1 })}
                  />
                </View>
                <Text variant="caption" tone="soft">
                  days
                </Text>
              </Card>
            </Animated.View>
          ) : (
            <Chip label="My cycle isn’t 28 days" role="button" icon="pencil" onPress={() => onChange({ ...draft, customCycle: true })} />
          )}
        </Reveal>
      ) : null}

      {error ? (
        <Animated.View entering={enterFade()} layout={glide}>
          <InlineNotice tone="error" message={error} />
        </Animated.View>
      ) : dueDate ? (
        <Animated.View layout={glide}>
          <DatePreview dueDate={dueDate} today={today} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** "You're 12 weeks, 3 days. Baby is about the size of a passion fruit", with the fruit in a hand. */
export function DatePreview({ dueDate, today }: { dueDate: ISODate; today: ISODate }) {
  const clock = pregnancyClock(dueDate, today);
  const size = babySize(clock.gestationalDays);
  return (
    <Reveal index={0}>
      <Card seed="date-preview" tone="sea" tilt={-0.5}>
        <View style={styles.previewRow}>
          <View style={styles.flex}>
            <Text variant="label" tone="soft">
              That makes you
            </Text>
            <Text variant="heading" accessibilityLiveRegion="polite">
              {clock.gestationalDays < 0 ? 'Not pregnant yet' : formatGestationalAge(clock.week, clock.dayOfWeek)}
            </Text>
            <Text variant="small">
              Due {formatDay(dueDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </Text>
            {size ? (
              <Text variant="small" tone="soft">
                Baby is about the size of {withArticle(size.fruit)}.
              </Text>
            ) : null}
          </View>
          {size ? <FruitArt week={size.week} width={120} ruler={false} label={`${size.fruit.name} resting on adult hands`} /> : null}
        </View>
      </Card>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cycleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cycleValue: { minWidth: 34, textAlign: 'center' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
