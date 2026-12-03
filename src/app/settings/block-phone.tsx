// Settings · Block apps on this iPhone. One-time setup, like One Sec: an iOS Shortcuts automation asks Bubble
// (focus-gate) whether you're focusing each time a distracting app opens, and only then shows Bubble's block screen.
// Focus can start from Home, a focus block, or the duck's button. Notifications use an iOS Focus named "Bubble".
import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Button, DetailHeader, Note, Screen, SectionLabel } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { appName } from '../../data/sampleData';
import { supabaseUrl } from '../../data/supabase';
import { colors, font, radius, type } from '../../theme';

export default function BlockPhone() {
  const { state } = useBubble();
  const [shared, setShared] = useState(false);
  const token = state.gateToken;
  const link = token && supabaseUrl ? `${supabaseUrl}/functions/v1/focus-gate?k=${token}` : null;
  const apps = state.settings.blockedAppIds.map(appName).join(', ') || 'your blocked apps';
  const share = async () => {
    if (!link) return;
    await Share.share({ message: link });
    setShared(true);
  };

  return (
    <Screen>
      <DetailHeader title="Block apps on this iPhone" />
      <Text style={[type.body, { marginBottom: 14 }]}>
        When focus is on (Start on Home, a focus block, or your duck’s button), opening {apps} sends you to Bubble first.
        Set it up once in Apple’s Shortcuts app.
      </Text>

      <SectionLabel>1 · YOUR PRIVATE LINK</SectionLabel>
      {link ? (
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Share your private blocking link" style={st.link}>
          <Text selectable style={[type.small, { color: colors.ink, flex: 1 }]} numberOfLines={2}>
            {link}
          </Text>
          <Feather name={shared ? 'check' : 'share'} size={18} color={colors.ink} />
        </Pressable>
      ) : (
        <Note>{state.user?.cloud ? 'Getting your link…' : 'Log in to get your blocking link.'}</Note>
      )}
      <Text style={[type.small, { marginTop: 6, marginBottom: 16 }]}>Keep it private: anyone with it can see whether you’re focusing.</Text>

      <SectionLabel>2 · MAKE THE AUTOMATION</SectionLabel>
      <View style={st.card}>
        <Step n={1}>Shortcuts app → Automation → + → App.</Step>
        <Step n={2}>Choose {apps}. Pick “Is Opened” and “Run Immediately”, then Next → New Blank Automation.</Step>
        <Step n={3}>Add “Get Contents of URL” and paste your link.</Step>
        <Step n={4}>Add “If”: Contents of URL · has any value.</Step>
        <Step n={5}>Inside the If, add “Open URLs” with Contents of URL. Done.</Step>
      </View>

      <SectionLabel>3 · QUIET NOTIFICATIONS</SectionLabel>
      <View style={st.card}>
        <Step n={1}>Settings → Focus → + → Custom, named “Bubble”.</Step>
        <Step n={2}>Allow the people and apps you picked in Bubble (Who can always reach you, Apps that get through).</Step>
        <Step n={3}>Turn on “Share Across Devices”. The Mac tracker turns Bubble Focus on and off with your focus session.</Step>
      </View>
      <Note icon="info">
        Apple only lets approved apps block other apps directly (Screen Time). Like One Sec, Bubble uses Shortcuts instead.
      </Note>
      {link ? <View style={{ marginTop: 16 }}><Button label={shared ? 'Share link again' : 'Share link'} onPress={share} /></View> : null}
    </Screen>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
      <View style={st.num}>
        <Text style={[type.small, { fontFamily: font.semibold, color: colors.ink }]}>{n}</Text>
      </View>
      <Text style={[type.small, { flex: 1, color: colors.ink }]}>{children}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, paddingBottom: 6, marginBottom: 16 },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center' },
});
