import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { FloatingTabBar, NavButton, Sidebar } from '@/components/navigation/AppNav';
import { useLastSeen } from '@/features/auth/useLastSeen';
import { useIsWide } from '@/theme';

const TABS = [
  { name: 'index', href: '/', label: 'Today', icon: 'today' },
  { name: 'weeks', href: '/weeks', label: 'Weeks', icon: 'weeks' },
  { name: 'baby', href: '/baby', label: 'Baby', icon: 'baby' },
  { name: 'predict', href: '/predict', label: 'Predict', icon: 'predict' },
  { name: 'care', href: '/care', label: 'Care', icon: 'care' },
] as const;

export default function TabsLayout() {
  const isWide = useIsWide();
  useLastSeen();

  const triggers = TABS.map((tab) => (
    <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
      <NavButton icon={tab.icon} label={tab.label} variant={isWide ? 'sidebar' : tab.name === 'baby' ? 'center' : 'bar'} />
    </TabTrigger>
  ));

  return (
    <Tabs style={[styles.root, isWide && styles.wide]}>
      {isWide ? (
        <TabList asChild>
          <Sidebar>{triggers}</Sidebar>
        </TabList>
      ) : null}
      <TabSlot style={styles.root} />
      {!isWide ? (
        <TabList asChild>
          <FloatingTabBar>{triggers}</FloatingTabBar>
        </TabList>
      ) : null}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wide: { flexDirection: 'row' },
});
