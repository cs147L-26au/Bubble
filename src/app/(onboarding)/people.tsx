// Step 3 · Who can always reach you? Contacts by letter, with search (HE #38).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Badge, Button, Check, Dialog, Row, Screen, SearchBox, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';
import { colors, font, radius } from '../../theme';

export default function People() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [ids, setIds] = useState<string[]>(state.settings.allowedContactIds);
  const [query, setQuery] = useState('');
  const [ask, setAsk] = useState(true); // "Allow contacts?" when the screen opens

  const shown = CONTACTS.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const letters = [...new Set(shown.map((c) => c.name[0].toUpperCase()))];

  const next = () => {
    actions.setAllowedContacts(ids);
    router.push('/(onboarding)/apps');
  };

  return (
    <Screen footer={<Button label="Continue" onPress={next} />}>
      <StepHeader step={3} />
      <Title title="Who can always reach you?" highlight="reach" subtitle="Choose the people who can get through during focus time." />
      <SearchBox value={query} onChangeText={setQuery} placeholder="Search contacts" />
      {letters.map((L) => (
        <View key={L}>
          <Text style={{ fontFamily: font.medium, fontSize: 11, color: colors.inkSoft, marginBottom: 6, marginLeft: 4 }}>{L}</Text>
          {shown
            .filter((c) => c.name[0].toUpperCase() === L)
            .map((c) => {
              const on = ids.includes(c.id);
              return (
                <View key={c.id} style={{ backgroundColor: colors.card, borderRadius: radius.md, marginBottom: 8, overflow: 'hidden' }}>
                  <Row
                    role="checkbox"
                    selected={on}
                    left={<Badge letter={c.name[0]} size={28} />}
                    label={c.name}
                    right={<Check on={on} />}
                    onPress={() => setIds((x) => (on ? x.filter((y) => y !== c.id) : [...x, c.id]))}
                  />
                </View>
              );
            })}
        </View>
      ))}
      {shown.length === 0 ? <Text style={{ fontFamily: font.regular, color: colors.inkSoft }}>No contacts match “{query}”.</Text> : null}
      <Dialog
        visible={ask}
        icon="user"
        title="Allow contacts?"
        body="Choose the people who can always reach you during focus time."
        cancel="Not Now"
        confirm="Allow"
        onCancel={() => setAsk(false)}
        onConfirm={() => setAsk(false)}
      />
    </Screen>
  );
}
