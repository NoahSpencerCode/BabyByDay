import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, type CardTone } from '@/components/Card';
import { Icon, type IconName } from '@/components/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { spacing } from '@/theme';

function Block({ icon, title, tone, children }: { icon: IconName; title: string; tone: CardTone; children: ReactNode }) {
  return (
    <Card seed={`privacy-${title}`} tone={tone}>
      <View style={styles.head}>
        <Icon name={icon} size={30} />
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

function Point({ children }: { children: ReactNode }) {
  return (
    <View style={styles.point}>
      <Text variant="body">•</Text>
      <Text variant="body" style={styles.flex}>
        {children}
      </Text>
    </View>
  );
}

/** The privacy page, in plain words (written with Washington's My Health My Data Act in mind). */
export default function Privacy() {
  return (
    <Screen maxWidth={680}>
      <Reveal index={0}>
        <PageHeader back title="Privacy" subtitle="Plain words about your details. Last updated December 13, 2026." />
      </Reveal>
      <Reveal index={1}>
        <Block icon="shield" title="The short version" tone="sea">
          <Point>No ads, no analytics, no trackers and no third-party scripts. We don’t sell or share your details with anyone.</Point>
          <Point>We keep only what the app needs to work, and you can delete it all, for good, in one tap.</Point>
          <Point>Pregnancy details are health information, and we treat them that way.</Point>
        </Block>
      </Reveal>
      <Reveal index={2}>
        <Block icon="lock" title="What we keep on our server" tone="card">
          <Point>An account with no name: the app starts without sign-up, so your account is just a random ID.</Point>
          <Point>
            Your pregnancy: the due date and how you worked it out (the date you entered and, for a last period, your cycle length), the baby’s nickname if you
            gave one, your region, units, and who you are (if you said).
          </Point>
          <Point>The last day you opened the app (at most once a day), so very old, unused accounts can be cleared out.</Point>
          <Point>Your email address, only if you choose to add one to keep your data.</Point>
        </Block>
      </Reveal>
      <Reveal index={3}>
        <Block icon="person" title="What stays on this device" tone="sand">
          <Point>Your answers in “About the parents” (like blood types and color vision). They never leave your device.</Point>
          <Point>The to-dos you tick, and display choices such as Fruit or Baby pictures and the skin tone.</Point>
        </Block>
      </Reveal>
      <Reveal index={4}>
        <Block icon="globe" title="Who helps us run it" tone="leaf">
          <Point>Supabase stores the account and pregnancy details (in the United States) and sends sign-in emails.</Point>
          <Point>Netlify hosts the app’s files. Fonts and pictures ship with the app, so nothing loads from anyone else.</Point>
          <Point>They process data only to run BabyByDay, under their own security and privacy terms.</Point>
        </Block>
      </Reveal>
      <Reveal index={5}>
        <Block icon="trash" title="Your choices" tone="coral">
          <Point>Delete everything: Settings, then “Delete everything”. It removes your account and all your pregnancy details from our server at once.</Point>
          <Point>See or change your details any time in Settings.</Point>
          <Point>Notifications are off, and we never send marketing emails.</Point>
          <Point>We never put your details in web addresses, and we don’t use tracking cookies.</Point>
        </Block>
      </Reveal>
      <Reveal index={6}>
        <Text variant="caption" tone="faint" align="center">
          BabyByDay gives general information, not medical advice. Always talk to your midwife or doctor about your own care.
        </Text>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  point: { flexDirection: 'row', gap: spacing.sm },
});
