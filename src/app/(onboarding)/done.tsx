// End of step 3 · You're all set!
import { useRouter } from 'expo-router';
import { Button, DuckCard, Screen, StepHeader, Title } from '../../components/ui';

export default function Done() {
  const router = useRouter();
  return (
    <Screen footer={<Button label="Learn about your duck" onPress={() => router.push('/(onboarding)/tutorial')} />}>
      <StepHeader step={3} />
      <Title title="You're all set!" highlight="set!" subtitle="Your duck is ready to help you focus!" />
      <DuckCard height={260} size={150} say="Let's do this!" />
    </Screen>
  );
}
