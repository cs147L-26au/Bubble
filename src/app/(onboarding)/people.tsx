// Step 4 of 4: who and what can still reach you during focus time.
// One list style with search (HE #38), choices can be toggled back (HE #27, #29),
// and a warning when an app is both blocked and allowed (Rec. 3).

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppIcon, Avatar, Button, Note, Screen, SelectRow, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { APPS, CONTACTS } from '../../data/sampleData';
import { colors, radius, type } from '../../theme';

const COMMUNICATION = APPS.filter((a) => a.category === 'communication' || a.category === 'work' || a.category === 'study');

export default function People() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [contacts, setContacts] = useState<string[]>(state.settings.allowedContactIds);
  const [apps, setApps] = useState<string[]>(state.settings.allowedAppIds);
  const [query, setQuery] = useState('');

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const shown = CONTACTS.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const conflicts = apps.filter((id) => state.settings.blockedAppIds.includes(id));

  const finish = () => {
    actions.setAllowedContacts(contacts);
    actions.setAllowedApps(apps);
    router.push('/(onboarding)/tutorial');
  };

  return (
    <Screen footer={<Button label="Finish setup" onPress={finish} />}>
      <StepHeader step={4} />
      <Title title="Who can still reach you?" subtitle="Calls and messages from these people always get through, even during focus time." />

      <View style={st.search}>
        <Feather name="search" size={16} color={colors.inkMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search contacts"
          placeholderTextColor={colors.inkMuted}
          style={st.searchInput}
          accessibilityLabel="Search contacts"
        />
      </View>
      {shown.map((c) => (
        <SelectRow key={c.id} label={c.name} left={<Avatar name={c.name} />} selected={contacts.includes(c.id)} onToggle={() => toggle(contacts, setContacts, c.id)} />
      ))}
      {shown.length === 0 ? <Text style={[type.caption, { marginBottom: 12 }]}>No contacts match “{query}”.</Text> : null}

      <Text style={[type.h2, { marginTop: 16, marginBottom: 4 }]}>Apps that get through</Text>
      <Text style={[type.caption, { marginBottom: 12 }]}>These can still send notifications during focus time.</Text>
      {conflicts.length ? (
        <Note icon="alert-triangle">
          {conflicts.map((id) => APPS.find((a) => a.id === id)?.name).join(', ')} {conflicts.length > 1 ? 'are' : 'is'} also on your blocked list. Allowing it here
          lets its notifications through.
        </Note>
      ) : null}
      {COMMUNICATION.map((a) => (
        <SelectRow key={a.id} label={a.name} left={<AppIcon id={a.id} />} selected={apps.includes(a.id)} onToggle={() => toggle(apps, setApps, a.id)} />
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: { flex: 1, paddingVertical: 12, marginLeft: 8, fontSize: 16, color: colors.ink },
});
