import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IslandScene } from '@/components/IslandScene';
import { fonts, spacing, useTheme } from '@/theme';

/** A first page while the app is built: who we are and what's coming. */
export default function Home() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={styles.column}>
        <IslandScene width={320} />
        <Text style={[styles.title, { color: colors.ink }]} accessibilityRole="header">
          BabyByDay
        </Text>
        <Text style={[styles.tagline, { color: colors.inkSoft }]}>
          Your baby, day by day: a calm, hand-drawn pregnancy companion with no pop-ups.
        </Text>
        <View style={[styles.note, { backgroundColor: colors.card, borderColor: colors.ink }]}>
          <Text style={[styles.noteText, { color: colors.ink }]}>We’re building it now. Coming soon to this island.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  column: { width: '100%', maxWidth: 520, alignItems: 'center', gap: spacing.lg },
  title: { fontFamily: fonts.displayHeavy, fontSize: 48, letterSpacing: 0.5, textAlign: 'center' },
  tagline: { fontFamily: fonts.bodyMedium, fontSize: 18, lineHeight: 26, textAlign: 'center' },
  note: {
    borderWidth: 2,
    borderRadius: 18,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    transform: [{ rotate: '-1deg' }],
  },
  noteText: { fontFamily: fonts.display, fontSize: 17, textAlign: 'center' },
});
