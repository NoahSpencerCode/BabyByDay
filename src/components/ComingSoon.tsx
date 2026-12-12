import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type ComingSoonProps = {
  icon: IconName;
  title: string;
  points: string[];
};

/** A friendly note for a part of the island that's still being drawn. */
export function ComingSoon({ icon, title, points }: ComingSoonProps) {
  return (
    <Card seed={`soon-${title}`} tone="sand" tilt={-0.6}>
      <View style={styles.head}>
        <Icon name={icon} size={36} />
        <View style={styles.flex}>
          <Text variant="label" tone="soft">
            Being drawn now
          </Text>
          <Text variant="heading">{title}</Text>
        </View>
      </View>
      <View style={styles.list}>
        {points.map((point) => (
          <View key={point} style={styles.point}>
            <Icon name="sparkle" size={18} />
            <Text variant="body" style={styles.flex}>
              {point}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  list: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
