import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IslandEmblem } from '@/components/IslandEmblem';
import { Reveal } from '@/components/motion/Reveal';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';

export default function NotFound() {
  return (
    <Screen maxWidth={460} contentStyle={styles.center}>
      <Reveal index={0}>
        <Card seed="not-found" tone="sand" tilt={-1}>
          <IslandEmblem size={64} />
          <Text variant="heading">This beach is empty</Text>
          <Text variant="body" tone="soft">
            We couldn’t find that page. It may have washed away.
          </Text>
          <Button title="Back to BabyByDay" onPress={() => router.replace('/')} />
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, justifyContent: 'center' },
});
