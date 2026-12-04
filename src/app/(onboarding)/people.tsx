// Step 4 · Who can always reach you? Contacts by letter, with search (HE #38).
//
// The "Allow contacts?" dialog is a soft ask: "Allow" then shows the real iOS contacts sheet
// (device.ts) and lists the phone's address book (D1 · after access, 2067:1636). "Not Now", or
// declining the iOS sheet, leads to "Bubble can't see your contacts" (D1 · No contacts access,
// 2286:1353). Names stay on the phone; only the chosen ids are saved. This is the last setup step
// (HE #3), so "Finish Setup" asks for notifications (soft ask, then the real iOS prompt) (HE #14).
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useOnboardingContacts } from '../../components/OnboardingContactsState';
import { Badge, Button, Check, Dialog, Row, Screen, SearchBox, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function People() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const ids = state.settings.allowedContactIds;
  const { access, setAccess, query, setQuery } = useOnboardingContacts();
  const [askNotifications, setAskNotifications] = useState(false);

  const all = state.phoneContacts ?? CONTACTS;
  const shown = all.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const letters = [...new Set(shown.map((c) => c.name[0].toUpperCase()))];

  const finish = async (allow: boolean) => {
    setAskNotifications(false);
    if (allow) await actions.allowNotifications();
    router.push('/(onboarding)/done');
  };

  return (
    <Screen footer={<Button label="Finish Setup" onPress={() => setAskNotifications(true)} />}>
      <StepHeader step={4} />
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
                        onPress={() => actions.setAllowedContacts(on ? ids.filter((id) => id !== c.id) : [...ids, c.id])}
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
          <Text style={[type.h2, st.noAccessTitle]}>bubble can’t see your contacts</Text>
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
      {askNotifications && (
        <Dialog
          visible
          icon="bell"
          title="Allow notifications?"
          body="Get gentle focus reminders and updates from your duck."
          cancel="Not Now"
          confirm="Allow"
          onCancel={() => void finish(false)}
          onConfirm={() => void finish(true)}
        />
      )}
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
