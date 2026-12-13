import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { InlineNotice } from '@/components/InlineNotice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import type { Pregnancy } from '@/features/pregnancy/api';
import { formatLength, formatWeight, type Units } from '@/features/sizes/sizes';
import { addDays, formatDay, type ISODate } from '@/lib/dates';
import { radii, spacing, useTheme } from '@/theme';

import { birthOdds, birthstoneOf, groupOdds, hourOdds, starSign, weekdayOf } from './birthday';
import { CONFIDENCE_LABEL, REFERENCES, type Confidence, type PredictorId } from './catalog';
import { PERSON_LABEL, setTrait, updateFamily, type Family, type PersonId, type Traits } from './family';
import { BIRTH_SIZE, SEX_MYTHS, chineseChart, mayan, twinChance } from './fun';
import { predictBitter, predictBlood, predictColorBlindness, predictEyes, predictHeight, predictLeftHanded, predictMilk, predictRedHair } from './genetics';
import type { Dist } from './inherit';

export function formatChance(p: number): string {
  if (p < 0.01) return 'under 1%';
  if (p > 0.99) return 'over 99%';
  return `${Math.round(p * 100)}%`;
}

/** Five dots, from "just for fun" (one) to "real genetics" (five). */
export function ConfidenceMeter({ level }: { level: Confidence }) {
  const { colors } = useTheme();
  return (
    <View style={styles.meter} accessible accessibilityLabel={`How sure: ${CONFIDENCE_LABEL[level]}, ${level + 1} of 5`}>
      <View style={styles.dots}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.dot, { borderColor: colors.ink, backgroundColor: i <= level ? (level === 0 ? colors.accent : colors.primary) : 'transparent' }]} />
        ))}
      </View>
      <Text variant="caption" tone="soft">
        {CONFIDENCE_LABEL[level]}
      </Text>
    </View>
  );
}

/** Horizontal bars for a set of chances, largest first. */
export function ChanceBars({ rows }: { rows: { label: string; p: number }[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bars}>
      {rows.map((row) => (
        <View key={row.label} style={styles.barRow} accessible accessibilityLabel={`${row.label}: ${formatChance(row.p)}`}>
          <Text variant="smallStrong" style={styles.barLabel}>
            {row.label}
          </Text>
          <View style={[styles.track, { borderColor: colors.ink, backgroundColor: colors.card }]}>
            <View style={[styles.fill, { width: `${Math.max(2, row.p * 100)}%`, backgroundColor: colors.primary }]} />
          </View>
          <Text variant="small" tone="soft" style={styles.barValue}>
            {formatChance(row.p)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const rows = (dist: Dist, labels: Record<string, string>) =>
  Object.entries(labels)
    .map(([key, label]) => ({ label, p: dist[key] ?? 0 }))
    .sort((a, b) => b.p - a.p);

// ---------------------------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------------------------

type Option<V> = { value: V; label: string };
const YES_NO: Option<boolean>[] = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
];

/** One person's answer to one question, as chips; tapping the chosen chip again clears it. */
export function TraitChoice<K extends keyof Traits>({
  family,
  person,
  field,
  options,
  label,
}: {
  family: Family;
  person: PersonId;
  field: K;
  options: Option<NonNullable<Traits[K]>>[];
  /** The question; the person's name by default. */
  label?: string;
}) {
  const value = family.people[person]?.[field];
  return (
    <View style={styles.trait}>
      <Text variant="smallStrong">{label ?? PERSON_LABEL[person]}</Text>
      <View style={styles.chips}>
        {options.map((o) => (
          <Chip key={String(o.value)} label={o.label} selected={value === o.value} onPress={() => setTrait(person, field, value === o.value ? undefined : o.value)} />
        ))}
        <Chip label="Not sure" selected={value === undefined} onPress={() => setTrait(person, field, undefined)} />
      </View>
    </View>
  );
}

const EYES: Option<NonNullable<Traits['eyes']>>[] = [
  { value: 'brown', label: 'Brown' },
  { value: 'green', label: 'Green or hazel' },
  { value: 'blue', label: 'Blue or gray' },
];
const BLOOD: Option<NonNullable<Traits['blood']>>[] = ['A', 'B', 'AB', 'O'].map((v) => ({ value: v as NonNullable<Traits['blood']>, label: v }));
const RH: Option<boolean>[] = [
  { value: false, label: 'Rh positive' },
  { value: true, label: 'Rh negative' },
];

function People({ people, children }: { people: PersonId[]; children: (person: PersonId) => ReactNode }) {
  return <View style={styles.people}>{people.map((p) => <View key={p}>{children(p)}</View>)}</View>;
}

/** Grandparents are optional: they help find "hidden" genes a parent carries. */
function WithGrandparents({ family, field, children }: { family: Family; field: keyof Traits; children: (people: PersonId[]) => ReactNode }) {
  const grand: PersonId[] = ['motherMom', 'motherDad', 'fatherMom', 'fatherDad'];
  const answered = grand.some((g) => family.people[g]?.[field] !== undefined);
  const [open, setOpen] = useState(answered);
  return (
    <View style={styles.people}>
      {children(['mother', 'father'])}
      {open ? (
        children(grand)
      ) : (
        <Chip label="Add grandparents for a better guess" icon="plus" role="button" onPress={() => setOpen(true)} />
      )}
    </View>
  );
}

function NumberField({ label, value, onChange, hint }: { label: string; value: number | undefined; onChange: (value: number | undefined) => void; hint?: string }) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  return (
    <TextField
      label={label}
      hint={hint}
      value={draft}
      keyboardType="numeric"
      inputMode="numeric"
      onChangeText={(text) => {
        setDraft(text);
        const n = Number(text.replace(',', '.'));
        onChange(text.trim() && Number.isFinite(n) && n > 0 ? n : undefined);
      }}
    />
  );
}

function HeightField({ family, person, units }: { family: Family; person: 'mother' | 'father'; units: Units }) {
  const cm = family.people[person]?.heightCm;
  const set = (value: number | undefined) => setTrait(person, 'heightCm', value && value > 100 && value < 230 ? value : undefined);
  if (units === 'metric') return <NumberField label={`${PERSON_LABEL[person]}: height (cm)`} value={cm ? Math.round(cm) : undefined} onChange={set} />;
  return (
    <NumberField
      label={`${PERSON_LABEL[person]}: height (inches)`}
      hint="5 ft 6 in is 66 inches"
      value={cm ? Math.round(cm / 2.54) : undefined}
      onChange={(inches) => set(inches ? inches * 2.54 : undefined)}
    />
  );
}

/** The questions a predictor needs, right on its page. */
export function PredictorInputs({ id, family, units }: { id: PredictorId; family: Family; units: Units }) {
  switch (id) {
    case 'eyes':
      return <WithGrandparents family={family} field="eyes">{(ps) => <People people={ps}>{(p) => <TraitChoice family={family} person={p} field="eyes" options={EYES} />}</People>}</WithGrandparents>;
    case 'blood':
      return (
        <WithGrandparents family={family} field="blood">
          {(ps) => (
            <People people={ps}>
              {(p) => (
                <View style={styles.pair}>
                  <TraitChoice family={family} person={p} field="blood" options={BLOOD} />
                  <TraitChoice family={family} person={p} field="rhNegative" options={RH} />
                </View>
              )}
            </People>
          )}
        </WithGrandparents>
      );
    case 'red-hair':
      return <WithGrandparents family={family} field="redHair">{(ps) => <People people={ps}>{(p) => <TraitChoice family={family} person={p} field="redHair" options={YES_NO} />}</People>}</WithGrandparents>;
    case 'color-vision':
      return <People people={['mother', 'father', 'motherDad', 'motherMom']}>{(p) => <TraitChoice family={family} person={p} field="colorBlind" options={YES_NO} />}</People>;
    case 'bitter-taste':
      return <WithGrandparents family={family} field="bitterTaster">{(ps) => <People people={ps}>{(p) => <TraitChoice family={family} person={p} field="bitterTaster" options={YES_NO} />}</People>}</WithGrandparents>;
    case 'milk':
      return <WithGrandparents family={family} field="digestsMilk">{(ps) => <People people={ps}>{(p) => <TraitChoice family={family} person={p} field="digestsMilk" options={YES_NO} />}</People>}</WithGrandparents>;
    case 'left-handed':
      return <People people={['mother', 'father']}>{(p) => <TraitChoice family={family} person={p} field="leftHanded" options={YES_NO} />}</People>;
    case 'height':
      return (
        <View style={styles.people}>
          <HeightField family={family} person="mother" units={units} />
          <HeightField family={family} person="father" units={units} />
        </View>
      );
    case 'twins':
      return (
        <View style={styles.people}>
          <MotherAge family={family} />
          <View style={styles.trait}>
            <Text variant="smallStrong">Fraternal twins on the biological mother’s side?</Text>
            <View style={styles.chips}>
              {YES_NO.map((o) => (
                <Chip key={o.label} label={o.label} selected={family.twinsInFamily === o.value} onPress={() => updateFamily((f) => ({ ...f, twinsInFamily: f.twinsInFamily === o.value ? undefined : o.value }))} />
              ))}
            </View>
          </View>
          <View style={styles.trait}>
            <Text variant="smallStrong">Fertility treatment?</Text>
            <View style={styles.chips}>
              {(
                [
                  ['none', 'No'],
                  ['single', 'One embryo'],
                  ['multiple', 'More than one'],
                ] as const
              ).map(([value, label]) => (
                <Chip key={value} label={label} selected={family.ivf === value} onPress={() => updateFamily((f) => ({ ...f, ivf: f.ivf === value ? undefined : value }))} />
              ))}
            </View>
          </View>
        </View>
      );
    case 'chinese-chart':
    case 'mayan':
      return <MotherAge family={family} />;
    default:
      return null;
  }
}

export function MotherAge({ family }: { family: Family }) {
  return (
    <NumberField
      label="Biological mother’s age when the baby was conceived"
      value={family.motherAge}
      onChange={(age) => updateFamily((f) => ({ ...f, motherAge: age && age >= 12 && age <= 60 ? Math.round(age) : undefined }))}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------------------------

const conceptionOf = (pregnancy: Pregnancy) => addDays(pregnancy.due_date, -266);

function Conflict({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <InlineNotice
      title="Some answers don’t fit the usual rules"
      message="That can happen with a typo, adoption, a donor, or rare genetics. We’ve used each person’s own answer and set the others aside."
    />
  );
}

function Big({ children }: { children: ReactNode }) {
  return <Text variant="title">{children}</Text>;
}

function cm(units: Units, value: number) {
  return formatLength(value, units);
}

/** The result for a predictor, given what the family has entered. */
export function PredictorResult({ id, family, pregnancy, units, today }: { id: PredictorId; family: Family; pregnancy: Pregnancy; units: Units; today: ISODate }) {
  switch (id) {
    case 'eyes': {
      const r = predictEyes(family);
      return (
        <View style={styles.result}>
          <ChanceBars rows={rows(r.chances, { brown: 'Brown', green: 'Green or hazel', blue: 'Blue or gray' })} />
          {r.answered === 0 ? <Hint>Add eye colors above; until then these are population averages.</Hint> : null}
          <Conflict show={r.conflict} />
        </View>
      );
    }
    case 'blood': {
      const r = predictBlood(family);
      const top = Object.entries(r.combined)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([label, p]) => ({ label, p }));
      return (
        <View style={styles.result}>
          <ChanceBars rows={top} />
          <Hint>Other types: {formatChance(1 - top.reduce((s, x) => s + x.p, 0))} together.</Hint>
          <Conflict show={r.abo.conflict || r.rh.conflict} />
          {family.people.mother?.rhNegative ? (
            <InlineNotice
              title="If you’re Rh negative"
              message="Your midwife or doctor will talk with you about anti-D (Rh immune globulin), which protects future pregnancies. It’s a routine part of care."
            />
          ) : null}
        </View>
      );
    }
    case 'red-hair': {
      const r = predictRedHair(family);
      return (
        <View style={styles.result}>
          <ChanceBars rows={rows(r.chances, { red: 'Red hair', other: 'Another color' })} />
          <Conflict show={r.conflict} />
        </View>
      );
    }
    case 'color-vision': {
      const r = predictColorBlindness(family);
      return (
        <View style={styles.result}>
          <ChanceBars
            rows={[
              { label: 'A son is color blind', p: r.son },
              { label: 'A daughter is color blind', p: r.daughter },
              { label: 'A daughter carries it', p: r.daughterCarrier },
            ]}
          />
          <Conflict show={r.conflict} />
        </View>
      );
    }
    case 'bitter-taste': {
      const r = predictBitter(family);
      return <ChanceBars rows={rows(r.chances, { yes: 'Tastes bitterness strongly', no: 'Barely tastes it' })} />;
    }
    case 'milk': {
      const r = predictMilk(family);
      return <ChanceBars rows={rows(r.chances, { yes: 'Digests milk as an adult', no: 'Lactose intolerant later' })} />;
    }
    case 'left-handed': {
      const r = predictLeftHanded(family);
      return (
        <View style={styles.result}>
          <ChanceBars
            rows={[
              { label: 'Right-handed', p: 1 - r.chance },
              { label: 'Left-handed', p: r.chance },
            ]}
          />
          {!r.known ? <Hint>Add both parents above; until then this is the average for everyone.</Hint> : null}
        </View>
      );
    }
    case 'height': {
      const h = predictHeight(family);
      if (!h) return <Hint>Add both parents’ heights above.</Hint>;
      return (
        <View style={styles.result}>
          <Text variant="body">
            A boy: about <Text variant="bodyStrong">{cm(units, h.boy.center)}</Text> ({cm(units, h.boy.low)} to {cm(units, h.boy.high)})
          </Text>
          <Text variant="body">
            A girl: about <Text variant="bodyStrong">{cm(units, h.girl.center)}</Text> ({cm(units, h.girl.low)} to {cm(units, h.girl.high)})
          </Text>
        </View>
      );
    }
    case 'birthday':
      return <BirthdayResult pregnancy={pregnancy} today={today} />;
    case 'twins': {
      if (family.ivf === 'single' || family.ivf === 'multiple') {
        return <Hint>With fertility treatment, the odds depend mostly on how many embryos were transferred. Your clinic can tell you your own chances.</Hint>;
      }
      const t = twinChance(family.motherAge ?? null, family.twinsInFamily);
      return (
        <View style={styles.result}>
          <Big>About 1 in {Math.round(1 / t.chance)}</Big>
          <Text variant="body" tone="soft">
            {formatChance(t.chance)} chance of twins{t.byAge ? ' for her age' : ''}
            {family.twinsInFamily ? ', with fraternal twins in her family' : ''}.
          </Text>
        </View>
      );
    }
    case 'birth-size':
      return (
        <View style={styles.result}>
          {(['boy', 'girl'] as const).map((sex) => {
            const s = BIRTH_SIZE[sex];
            return (
              <Text key={sex} variant="body">
                A {sex}: about <Text variant="bodyStrong">{formatWeight(s.weightKg[1] * 1000, units)}</Text> and {formatLength(s.lengthCm[1], units)} long. Most are{' '}
                {formatWeight(s.weightKg[0] * 1000, units)} to {formatWeight(s.weightKg[2] * 1000, units)}.
              </Text>
            );
          })}
        </View>
      );
    case 'chinese-chart': {
      const r = chineseChart(family.motherAge, conceptionOf(pregnancy));
      if (!r) return <Hint>Add the mother’s age above (the chart covers ages 17 to 44).</Hint>;
      return (
        <View style={styles.result}>
          <Big>The chart says: {r.answer}</Big>
          <Text variant="small" tone="soft">
            Lunar age {r.lunarAge}, lunar month {r.lunarMonth} of conception. Tested on 2.8 million births, it was right about half the time.
          </Text>
        </View>
      );
    }
    case 'mayan': {
      if (!family.motherAge) return <Hint>Add the mother’s age above.</Hint>;
      const conception = conceptionOf(pregnancy);
      const answer = mayan(family.motherAge, conception);
      return (
        <View style={styles.result}>
          <Big>It says: {answer}</Big>
          <Text variant="small" tone="soft">
            Age {family.motherAge} plus month {Number(conception.slice(5, 7))} of conception. A coin flip is just as good.
          </Text>
        </View>
      );
    }
    case 'old-tales':
      return (
        <View style={styles.result}>
          {SEX_MYTHS.map((m) => (
            <View key={m.myth} style={styles.tale}>
              <Text variant="bodyStrong">“{m.myth}”</Text>
              <Text variant="body">{m.found}</Text>
              <Text variant="caption" tone="faint">
                {REFERENCES[m.source]?.title}
              </Text>
            </View>
          ))}
        </View>
      );
    default:
      return null;
  }
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <Text variant="small" tone="soft">
      {children}
    </Text>
  );
}

function BirthdayResult({ pregnancy, today }: { pregnancy: Pregnancy; today: ISODate }) {
  const { colors } = useTheme();
  const odds = birthOdds(pregnancy.due_date, today);
  const hours = hourOdds();
  const peak = Math.max(...hours);
  const day = (d: ISODate) => formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' });
  if (odds.pastModel || odds.days.length === 0) {
    return <Hint>Past 43 weeks, birth is planned with your midwife or doctor, so there are no odds to show.</Hint>;
  }
  const signs = groupOdds(odds.days, starSign).slice(0, 3);
  const stones = groupOdds(odds.days, birthstoneOf).slice(0, 3);
  const weekdays = groupOdds(odds.days, weekdayOf);
  return (
    <View style={styles.result}>
      <ChanceBars
        rows={[
          { label: 'In the next 72 hours', p: odds.next72Hours },
          { label: 'On the due date', p: odds.onDueDate },
          { label: 'Within a week of it', p: odds.withinAWeek },
        ]}
      />
      <Text variant="body">
        Most likely single day: <Text variant="bodyStrong">{day(odds.likeliest.date)}</Text>. Half of babies like this one arrive between {day(odds.middleHalf.from)} and{' '}
        {day(odds.middleHalf.to)}.
      </Text>
      <Text variant="subheading">Star sign</Text>
      <ChanceBars rows={signs.map((s) => ({ label: s.name, p: s.chance }))} />
      <Text variant="subheading">Birthstone</Text>
      <ChanceBars rows={stones.map((s) => ({ label: s.name, p: s.chance }))} />
      <Text variant="subheading">Day of the week</Text>
      <Text variant="small" tone="soft">
        Babies who come on their own are spread evenly across the week: about {formatChance(weekdays[0]?.chance ?? 1 / 7)} each day. Planned births fall mostly on
        weekdays.
      </Text>
      <Text variant="subheading">The night-owl clock</Text>
      <View style={styles.clock} accessible accessibilityLabel="Births that start on their own are a little more likely in the small hours, peaking around 4 a.m.">
        {hours.map((p, h) => (
          <View key={h} style={[styles.hour, { height: 12 + 46 * ((p - Math.min(...hours)) / (peak - Math.min(...hours))), backgroundColor: h < 7 ? colors.primary : colors.wash.sea, borderColor: colors.ink }]} />
        ))}
      </View>
      <View style={styles.clockLabels}>
        {['midnight', '6 am', 'noon', '6 pm'].map((l) => (
          <Text key={l} variant="caption" tone="faint">
            {l}
          </Text>
        ))}
      </View>
      <Text variant="small" tone="soft">
        When labor starts on its own, babies are a little more likely to arrive in the small hours, peaking around 4 a.m.
      </Text>
    </View>
  );
}

/** A one-line summary for the list of predictors. */
export function summary(id: PredictorId, family: Family, pregnancy: Pregnancy, today: ISODate, units: Units): string | null {
  const top = (dist: Dist, labels: Record<string, string>) =>
    rows(dist, labels)
      .slice(0, 2)
      .map((r) => `${r.label} ${formatChance(r.p)}`)
      .join(' · ');
  switch (id) {
    case 'eyes':
      return predictEyes(family).answered ? top(predictEyes(family).chances, { brown: 'Brown', green: 'Green', blue: 'Blue' }) : null;
    case 'blood':
      return family.people.mother?.blood || family.people.father?.blood ? top(predictBlood(family).combined, Object.fromEntries(Object.keys(predictBlood(family).combined).map((k) => [k, k]))) : null;
    case 'red-hair':
      return `Red hair ${formatChance(predictRedHair(family).chances.red ?? 0)}`;
    case 'height': {
      const h = predictHeight(family);
      return h ? `Boy about ${formatLength(h.boy.center, units)} · Girl about ${formatLength(h.girl.center, units)}` : null;
    }
    case 'birthday': {
      const odds = birthOdds(pregnancy.due_date, today);
      return odds.days.length ? `Next 72 hours ${formatChance(odds.next72Hours)}` : null;
    }
    case 'left-handed':
      return `Left-handed ${formatChance(predictLeftHanded(family).chance)}`;
    case 'twins':
      return family.ivf && family.ivf !== 'none' ? null : `About 1 in ${Math.round(1 / twinChance(family.motherAge ?? null, family.twinsInFamily).chance)}`;
    default:
      return null;
  }
}

export function goToPredictor(id: PredictorId) {
  router.push({ pathname: '/predictor/[id]', params: { id } });
}

export function MeterLegend() {
  return (
    <View style={styles.legend}>
      <Icon name="info" size={20} wash={false} />
      <Text variant="caption" tone="soft" style={styles.flex}>
        Every predictor shows how sure it is, from real genetics (five dots) to just for fun (one), with its sources.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  meter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  bars: { gap: spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: 132 },
  track: { flex: 1, height: 14, borderRadius: radii.pill, borderWidth: 1.5, overflow: 'hidden' },
  fill: { height: '100%' },
  barValue: { width: 70, textAlign: 'right' },
  trait: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  people: { gap: spacing.md },
  pair: { gap: spacing.sm },
  result: { gap: spacing.md },
  tale: { gap: 2 },
  clock: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 62 },
  hour: { flex: 1, borderWidth: 1, borderRadius: 3 },
  clockLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', paddingHorizontal: spacing.sm },
});
