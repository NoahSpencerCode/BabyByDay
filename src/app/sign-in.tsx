import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { InlineNotice } from '@/components/InlineNotice';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { sendSignInLink } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { haptics } from '@/lib/haptics';
import { enterFade, glide, spacing } from '@/theme';

/** For someone who saved their data with an email: we send a one-tap sign-in link. */
export default function SignIn() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('That email address doesn’t look right.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendSignInLink(address);
      setSentTo(address);
      haptics.success();
    } catch (e) {
      setError(friendlyError(e));
      haptics.error();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen maxWidth={520}>
      <Reveal index={0}>
        <PageHeader back title="Open your saved details" subtitle="Use the email you saved BabyByDay with. We’ll send you a link: no password needed." />
      </Reveal>
      {sentTo ? (
        <Animated.View entering={enterFade()} layout={glide}>
          <Card seed="signin-sent" tone="sea" tilt={-0.6}>
            <Icon name="mail" size={40} />
            <Text variant="heading">Check your inbox</Text>
            <Text variant="body">
              We sent a link to <Text variant="bodyStrong">{sentTo}</Text>. Open it on this device to pick up where you left off. It
              can take a minute, so peek in spam too.
            </Text>
            <Button title="Use a different email" variant="ghost" size="sm" onPress={() => setSentTo(null)} />
          </Card>
        </Animated.View>
      ) : (
        <Reveal index={1} style={styles.form}>
          <TextField
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            autoFocus
            error={error && !/couldn’t find/.test(error) ? error : null}
            onSubmitEditing={send}
          />
          {error && /couldn’t find/.test(error) ? <InlineNotice tone="error" message={error} /> : null}
          <Button title="Email me a link" size="lg" fullWidth loading={busy} onPress={send} />
        </Reveal>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
