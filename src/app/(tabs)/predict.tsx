import { ComingSoon } from '@/components/ComingSoon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';

export default function Predict() {
  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Baby predictors" subtitle="Real genetics, birthday odds, and a few old wives’ tales for fun." />
      </Reveal>
      <Reveal index={1}>
        <ComingSoon
          icon="predict"
          title="What might your baby be like?"
          points={[
            'Eye color, red hair, height and blood type from real genetics',
            'Birthday odds, with the chance of each day',
            'The Chinese gender chart and other fun ones, clearly marked as fun',
            'A confidence meter and sources on every prediction',
          ]}
        />
      </Reveal>
    </Screen>
  );
}
