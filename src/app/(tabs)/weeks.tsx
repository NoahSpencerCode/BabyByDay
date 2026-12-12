import { ComingSoon } from '@/components/ComingSoon';
import { Reveal } from '@/components/motion/Reveal';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';

export default function Weeks() {
  return (
    <Screen tabBar>
      <Reveal index={0}>
        <PageHeader title="Week by week" subtitle="Every week of the journey, from conception to birth." />
      </Reveal>
      <Reveal index={1}>
        <ComingSoon
          icon="weeks"
          title="Your week-by-week guide"
          points={[
            'A fruit for every week, drawn at true size in a hand',
            'How your baby is growing, and what your body is doing',
            'Common symptoms and what helps',
            'Foods to enjoy and foods to avoid, for the US or the UK',
            'Appointments, tests and a myth-buster each week',
          ]}
        />
      </Reveal>
    </Screen>
  );
}
