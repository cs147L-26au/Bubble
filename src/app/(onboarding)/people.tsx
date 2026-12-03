// Step 3 · Who can always reach you? Contacts by letter, with search (HE #38).
//
// The "Allow contacts?" dialog is a soft ask: "Allow" then shows the real iOS contacts sheet
// (device.ts) and lists the phone's address book (D1 · after access, 2067:1636). "Not Now", or
// declining the iOS sheet, leads to "Bubble can't see your contacts" (D1 · No contacts access,
// 2286:1353). Names stay on the phone; only the chosen ids are saved.
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Check, Dialog, Row, Screen, SearchBox, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

/** Where the permission step stands: the stand-in sheet is open, contacts are readable, or access was denied. */
type Access = 'asking' | 'loading' | 'granted' | 'denied';

export default function People() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [ids, setIds] = useState<string[]>(state.settings.allowedContactIds);
  const [query, setQuery] = useState('');
  const [access, setAccess] = useState<Access>('asking');

  const all = state.phoneContacts ?? CONTACTS;
  const shown = all.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const letters = [...new Set(shown.map((c) => c.name[0].toUpperCase()))];

  const next = () => {
    actions.setAllowedContacts(ids);
    router.push('/(onboarding)/apps');
  };

  return (
    <Screen footer={<Button label="Next" onPress={next} />}>
      <StepHeader step={3} />
      <Title title="Who can always reach you?" highlight="reach" subtitle="Choose the people who can get through during focus time." />

      {access === 'loading' ? <ActivityIndicator color={colors.ink} style={{ marginTop: 24 }} /> : null}

      {access === 'granted' && all.length === 0 ? <Text style={type.body}>There are no contacts on this phone yet.</Text> : null}

      {access === 'granted' ? (
        <>
          <SearchBox value={query} onChangeText={setQuery} placeholder="Search contacts" />
          {letters.map((L) => (
            <View key={L}>
              <Text style={st.letter}>{L}</Text>
              {shown
                .filter((c) => c.name[0].toUpperCase() === L)
                .map((c) => {
                  const on = ids.includes(c.id);
                  return (
                    <View key={c.id} style={st.contact}>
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
          {shown.length === 0 ? <Text style={type.body}>No contacts match “{query}”.</Text> : null}
        </>
      ) : null}

      {access === 'denied' ? (
        <View style={st.noAccess}>
          <Badge icon="user" size={44} />
          <Text style={[type.h2, st.noAccessTitle]}>Bubble can’t see your contacts</Text>
          <Text style={[type.small, st.noAccessBody]}>You can still finish setup. Allow access in iOS Settings to choose people who can reach you.</Text>
          <View style={st.noAccessButton}>
            {/* iOS only asks once; after that, contacts access is changed in Settings. */}
            <Button label="Open iOS Settings" small onPress={() => { void Linking.openSettings().catch(() => {}); }} />
          </View>
        </View>
      ) : null}

      <Dialog
        visible={access === 'asking'}
        icon="user"
        title="Allow contacts?"
        body="Choose the people who can always reach you during focus time."
        cancel="Not Now"
        confirm="Allow"
        onCancel={() => setAccess('denied')}
        onConfirm={async () => {
          setAccess('loading');
          const p = await actions.syncContacts(true);
          setAccess(p === 'granted' ? 'granted' : 'denied');
        }}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  letter: { fontFamily: font.medium, fontSize: 11, color: colors.inkSoft, marginBottom: 6, marginLeft: 4 },
  contact: { backgroundColor: colors.card, borderRadius: radius.md, marginBottom: 8, overflow: 'hidden' },
  noAccess: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 22, alignItems: 'center' },
  noAccessTitle: { textAlign: 'center', marginTop: 14 },
  noAccessBody: { textAlign: 'center', marginTop: 8 },
  noAccessButton: { marginTop: 18 },
});
