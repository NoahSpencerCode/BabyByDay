import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptics } from '@/lib/haptics';
import { formatDay, parseISODate, toISODate, type ISODate } from '@/lib/dates';
import { radii, spacing, useTheme } from '@/theme';

import { DrawnBox } from './drawn/DrawnBox';
import { seedFrom, sketchPath } from './drawn/sketch';
import { IconButton } from './IconButton';
import { Text } from './Text';

type DrawnCalendarProps = {
  value: ISODate | null;
  onChange: (date: ISODate) => void;
  /** Earliest and latest days that can be picked. */
  min: ISODate;
  max: ISODate;
  today: ISODate;
};

/** 0 = Sunday … 6 = Saturday, from the device's region where the browser says. */
function firstDayOfWeek(): number {
  try {
    const locale = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    if (info) return info.firstDay % 7;
    return /-(US|CA|MX|BR|JP|IL|PH|KR|TW|HK|IN|ZA)$/i.test(locale.baseName) ? 0 : 1;
  } catch {
    return 0;
  }
}

const FIRST_DAY = firstDayOfWeek();
const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth();

/** A month on paper: tap a day to pick it; the chosen day gets a drawn circle. */
export function DrawnCalendar({ value, onChange, min, max, today }: DrawnCalendarProps) {
  const { colors } = useTheme();
  const start = value ?? (today < min ? min : today > max ? max : today);
  const [month, setMonth] = useState(() => {
    const d = parseISODate(start);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const minMonth = monthKey(parseISODate(min));
  const maxMonth = monthKey(parseISODate(max));
  const shown = monthKey(month);
  const move = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  const lead = (month.getDay() - FIRST_DAY + 7) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (ISODate | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(month.getFullYear(), month.getMonth(), i + 1))),
  ];
  while (cells.length % 7) cells.push(null);

  const weekdays = Array.from({ length: 7 }, (_, i) => {
    // 2023-01-01 was a Sunday.
    const d = new Date(2023, 0, 1 + ((FIRST_DAY + i) % 7));
    return {
      short: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      long: d.toLocaleDateString(undefined, { weekday: 'long' }),
    };
  });

  return (
    <DrawnBox seed="calendar" fill={colors.card} radius={radii.lg} shadow style={styles.box}>
      <View style={styles.header}>
        <IconButton icon="back" accessibilityLabel="Previous month" size={40} disabled={shown <= minMonth} onPress={() => move(-1)} />
        <Text variant="subheading" accessibilityRole="header" accessibilityLiveRegion="polite">
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </Text>
        <IconButton icon="forward" accessibilityLabel="Next month" size={40} disabled={shown >= maxMonth} onPress={() => move(1)} />
      </View>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {weekdays.map((day) => (
          <View key={day.long} style={styles.cell}>
            <Text variant="caption" tone="soft">
              {day.short}
            </Text>
          </View>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((date, c) => {
            if (!date) return <View key={`empty-${c}`} style={styles.cell} />;
            const disabled = date < min || date > max;
            const selected = date === value;
            const isToday = date === today;
            return (
              <Pressable
                key={date}
                disabled={disabled}
                onPress={() => {
                  haptics.select();
                  onChange(date);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${formatDay(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${isToday ? ', today' : ''}`}
                accessibilityState={{ selected, disabled }}
                style={styles.cell}>
                {selected ? <DayCircle seed={date} color={colors.primary} ink={colors.ink} /> : null}
                {isToday && !selected ? <TodayMark color={colors.accent} /> : null}
                <Text
                  variant={selected || isToday ? 'bodyStrong' : 'body'}
                  color={selected ? colors.primaryInk : disabled ? colors.inkFaint : colors.ink}
                  style={disabled ? styles.disabledText : null}>
                  {parseISODate(date).getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </DrawnBox>
  );
}

function DayCircle({ seed, color, ink }: { seed: string; color: string; ink: string }) {
  const paths = sketchPath('M 38 22 A 17 16 0 1 1 4 22 A 17 16 0 1 1 38 22 Z', {
    seed: seedFrom(seed),
    fill: color,
    stroke: ink,
    strokeWidth: 2,
    roughness: 1,
    maxOffset: 1.6,
  });
  return (
    <Svg width={42} height={44} viewBox="0 0 42 44" style={StyleSheet.absoluteFill} pointerEvents="none">
      {paths.map((p, i) => (
        <Path key={i} d={p.d} fill={p.fill && p.fill !== 'none' ? p.fill : 'none'} stroke={p.stroke} strokeWidth={p.strokeWidth} strokeLinecap="round" />
      ))}
    </Svg>
  );
}

function TodayMark({ color }: { color: string }) {
  return (
    <Svg width={42} height={44} viewBox="0 0 42 44" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d="M 12 35 Q 17 38, 21 35 T 30 35" stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.md, gap: spacing.xxs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabledText: { opacity: 0.5 },
});
