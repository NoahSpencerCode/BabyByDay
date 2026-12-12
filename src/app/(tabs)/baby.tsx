import { ComingSoon } from '@/components/ComingSoon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';

export default function Baby() {
  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Your baby in 3D" subtitle="From a single cell to a newborn, one day at a time." />
      </Reveal>
      <Reveal index={1}>
        <ComingSoon
          icon="baby"
          title="A hand-drawn 3D baby for every day"
          points={[
            'Slide through every day, from the first cell to birth',
            'Turn and zoom, with milestones like the first heartbeat',
            'Anatomy checked against embryology research',
            'Drawn in soft ink and color to match the island',
          ]}
        />
      </Reveal>
    </Screen>
  );
}
