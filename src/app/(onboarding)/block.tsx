// Step 3 of 4 (part 1): choose apps to block.
// Says plainly what blocking does (HE #16), uses the same app icons as Settings
// (HE #5), square checkboxes for multi-select (HE #61), and Next is disabled
// until something is chosen, with an explicit Skip (HE #18).

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { AppIcon, Button, Note, Screen, SelectRow, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { APPS } from '../../data/sampleData';
import { type } from '../../theme';

const SUGGESTED = ['social', 'entertainment'];

export default function Block() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [selected, setSelected] = useState<string[]>(state.settings.blockedAppIds);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const next = () => {
    actions.setBlockedApps(selected);
    router.push('/(onboarding)/hours');
  };
  const skip = () => {
    actions.setBlockedApps([]);
    router.push('/(onboarding)/hours');
  };

  const suggested = APPS.filter((a) => SUGGESTED.includes(a.category));
  const others = APPS.filter((a) => !SUGGESTED.includes(a.category));

  return (
    <Screen
      footer={
        <>
          <Button
            label={selected.length ? `Block ${selected.length} app${selected.length > 1 ? 's' : ''}` : 'Choose at least one app'}
            onPress={next}
            disabled={selected.length === 0}
          />
          <Button label="Skip blocking for now" kind="text" onPress={skip} />
        </>
      }
    >
      <StepHeader step={3} />
      <Title title="What pulls you away?" subtitle="Pick the apps you'd like a little space from." />
      <Note>During your focus hours these apps are blocked. People and apps you allow in the next step still get through.</Note>

      <Text style={[type.h2, { marginBottom: 10 }]}>Usually distracting</Text>
      {suggested.map((a) => (
        <SelectRow key={a.id} label={a.name} left={<AppIcon id={a.id} />} selected={selected.includes(a.id)} onToggle={() => toggle(a.id)} />
      ))}
      <Text style={[type.h2, { marginTop: 12, marginBottom: 10 }]}>Other apps</Text>
      {others.map((a) => (
        <SelectRow key={a.id} label={a.name} left={<AppIcon id={a.id} />} selected={selected.includes(a.id)} onToggle={() => toggle(a.id)} />
      ))}
    </Screen>
  );
}
