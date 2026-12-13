import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IslandEmblem } from '@/components/IslandEmblem';
import { InlineNotice } from '@/components/InlineNotice';
import { Reveal } from '@/components/motion/Reveal';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { deleteAccount } from '@/features/auth/AuthProvider';
import { clearChecklist } from '@/features/content/checklist';
import { clearFamily } from '@/features/predict/family';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme';

import { useUpdatePregnancy, type Pregnancy } from './api';

/** What someone sees after marking a pregnancy as ended: no baby content, just support and choices. */
export function AfterPregnancy({ pregnancy, onStartAgain }: { pregnancy: Pregnancy; onStartAgain: () => void }) {
  const update = useUpdatePregnancy();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loss = pregnancy.status === 'loss' || pregnancy.status === 'ended';
  const name = pregnancy.nickname?.trim();

  async function removeEverything() {
    setError(null);
    try {
      await Promise.all([clearFamily(), clearChecklist()]);
      await deleteAccount();
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  return (
    <Screen maxWidth={560}>
      <Reveal index={0}>
        <View style={styles.head}>
          <IslandEmblem size={64} />
          <Text variant="title" align="center">
            {loss ? 'We’re so sorry' : 'Congratulations'}
          </Text>
          <Text variant="body" tone="soft" align="center">
            {loss
              ? 'There’s no right way to feel, and no rush. The week-by-week content has stopped. You can come back whenever you’re ready, or not at all.'
              : `Welcome to the world${name ? `, ${name}` : ''}. The pregnancy content has stopped, and your details are still here if you want them.`}
          </Text>
        </View>
      </Reveal>
      {loss ? (
        <Reveal index={1}>
          <Card seed="after-support" tone="sand" onPress={() => router.push({ pathname: '/guide/[id]', params: { id: 'loss-support' } })} accessibilityLabel="Support after a loss">
            <Text variant="heading">Support, and what to expect</Text>
            <Text variant="body">Recovering physically, when to get help urgently, and people you can talk to, for you and your partner.</Text>
            <Text variant="smallStrong" tone="primary">
              Open the guide
            </Text>
          </Card>
        </Reveal>
      ) : null}
      <Reveal index={2}>
        <Card seed="after-choices" tone="card">
          <Text variant="subheading">When you’re ready</Text>
          <View style={styles.buttons}>
            <Button title="Start a new pregnancy" variant="secondary" onPress={onStartAgain} />
            <Button title="I marked this by mistake" variant="ghost" loading={update.isPending} onPress={() => update.mutate({ id: pregnancy.id, patch: { status: 'active' } })} />
          </View>
          {confirmDelete ? (
            <View style={styles.confirm}>
              <Text variant="bodyStrong">Delete everything for good? This can’t be undone.</Text>
              {error ? <InlineNotice tone="error" message={error} /> : null}
              <View style={styles.buttons}>
                <Button title="Keep it" variant="secondary" size="sm" onPress={() => setConfirmDelete(false)} />
                <Button title="Delete everything" variant="danger" size="sm" onPress={() => void removeEverything()} />
              </View>
            </View>
          ) : (
            <Button title="Delete everything…" variant="ghost" size="sm" onPress={() => setConfirmDelete(true)} />
          )}
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  buttons: { gap: spacing.sm },
  confirm: { gap: spacing.sm },
});
