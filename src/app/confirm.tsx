import type { EmailOtpType } from '@supabase/supabase-js';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InlineNotice } from '@/components/InlineNotice';
import { IslandEmblem } from '@/components/IslandEmblem';
import { Reveal } from '@/components/motion/Reveal';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { fetchActivePregnancy } from '@/features/pregnancy/api';
import { friendlyError } from '@/lib/errors';
import { haptics } from '@/lib/haptics';
import { queryClient, queryKeys } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

const LINK_TYPES = new Set<string>(['email', 'signup', 'magiclink', 'email_change']);

/**
 * Where links in BabyByDay's emails land (see supabase/templates). Mail
 * scanners open every link in an email to check it; if the link itself used
 * up the one-time token, the person would find it "already used". So the link
 * only opens this page, and the token is spent when a person taps the button.
 */
export default function ConfirmFromEmail() {
  const params = useLocalSearchParams<{ token_hash?: string; type?: string }>();
  const tokenHash = params.token_hash ?? '';
  const type = params.type && LINK_TYPES.has(params.type) ? (params.type as EmailOtpType) : null;
  const linking = type === 'email_change';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  async function confirm() {
    if (busy || !type) return;
    setBusy(true);
    setError(null);
    const { data, error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (verifyError) {
      setBusy(false);
      if (verifyError.code === 'otp_expired' || verifyError.status === 403) setExpired(true);
      else setError(friendlyError(verifyError));
      return;
    }
    haptics.success();
    // Load their details before leaving, so setup doesn't flash by on the way to Today.
    const userId = data.user?.id ?? data.session?.user.id;
    if (userId) {
      try {
        queryClient.setQueryData(queryKeys.pregnancy(userId), await fetchActivePregnancy());
      } catch {
        // Today loads them itself if this didn't work.
      }
    }
    router.replace('/');
  }

  const shell = (children: ReactNode) => (
    <Screen maxWidth={480} contentStyle={styles.center}>
      <Reveal index={0} style={styles.mark}>
        <IslandEmblem size={72} />
      </Reveal>
      <Reveal index={1}>
        <Card seed="confirm" tone="card">
          {children}
        </Card>
      </Reveal>
    </Screen>
  );

  if (!tokenHash || !type) {
    return shell(
      <>
        <Text variant="heading">This link isn’t complete</Text>
        <Text variant="body" tone="soft">
          Part of it may have been cut off on the way. Open the email and tap the button in it, or ask for a new link.
        </Text>
        <Button title="Go to BabyByDay" onPress={() => router.replace('/')} />
      </>,
    );
  }

  if (expired) {
    return shell(
      <>
        <Text variant="heading">That link has expired</Text>
        <Text variant="body" tone="soft">
          Email links work once and only for a short time. If you already tapped it, you’re all set. If not, ask for a fresh one.
        </Text>
        <Button title="Go to BabyByDay" onPress={() => router.replace('/')} />
      </>,
    );
  }

  return shell(
    <>
      <Text variant="heading">{linking ? 'Keep your data safe' : 'Open your saved details'}</Text>
      <Text variant="body" tone="soft">
        {linking
          ? 'One tap confirms your email. Your baby’s details will be saved to it, ready on any device.'
          : 'One tap and you’re back where you left off.'}
      </Text>
      {error ? <InlineNotice tone="error" message={error} /> : null}
      <Button title={linking ? 'Confirm my email' : 'Open BabyByDay'} size="lg" fullWidth loading={busy} onPress={confirm} />
    </>,
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, justifyContent: 'center' },
  mark: { alignItems: 'center', marginBottom: spacing.sm },
});
