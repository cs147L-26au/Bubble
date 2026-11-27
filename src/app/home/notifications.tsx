// Flow 6 · A walkable inbox for the Figma alerts.
// Wizard of Oz: these are sample notifications, not a push-notification feed;
// read/unread changes are local to this visit until a notification backend exists.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Coin, DetailHeader, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, type } from '../../theme';

export default function Notifications() {
  const router = useRouter();
  const { state } = useBubble();
  const [read, setRead] = useState<string[]>([]);
  const name = state.duck.name;
  const alerts = [
    { id: 'blocking', section: 'Today', title: 'Blocking starts in 10 min', body: '2–4 PM · 6 apps will be blocked', time: '1:50', unread: true, icon: <Badge icon="clock" size={36} />, open: () => router.push('/home/blocked-app') },
    { id: 'coins', section: 'Today', title: 'You earned 12 coins', body: 'For staying off blocked apps 9 AM–12 PM', time: '12:01', unread: true, icon: <View style={st.coin}><Coin size={23} /></View>, open: () => router.push('/(tabs)/duck') },
    { id: 'streak', section: 'Today', title: '7-day streak!', body: `${name} is doing a little dance`, time: '8:00', unread: false, icon: <Badge icon="zap" size={36} />, open: () => router.push('/home/streak') },
    { id: 'health', section: 'Yesterday', title: `${name} isn’t feeling great`, body: `3 hours on Instagram yesterday. Tap to help ${name}.`, time: 'Tue', unread: false, icon: <View style={st.duck}><Duck look="sick" size={23} still /></View>, open: () => router.push('/home/health') },
    { id: 'battery', section: 'Yesterday', title: `${name}’s battery is low (15%)`, body: 'Charge your duck so it can keep watch', time: 'Tue', unread: false, icon: <Badge icon="bluetooth" size={36} bg={colors.card} />, open: () => router.push('/settings/duck') },
  ];

  return (
    <Screen>
      <DetailHeader title="Notifications" />
      {['Today', 'Yesterday'].map((section) => (
        <View key={section}>
          <Text style={st.section}>{section}</Text>
          {alerts.filter((alert) => alert.section === section).map((alert, index, items) => {
            const unread = alert.unread && !read.includes(alert.id);
            return (
              <Pressable
                key={alert.id}
                accessibilityRole="button"
                accessibilityLabel={`${unread ? 'Unread. ' : ''}${alert.title}. ${alert.body}. ${alert.time}`}
                onPress={() => {
                  setRead((previous) => [...previous, alert.id]);
                  alert.open();
                }}
                style={({ pressed }) => [st.row, index < items.length - 1 && st.divider, pressed && { backgroundColor: colors.card }]}
              >
                <View style={st.dotSpace}>{unread ? <View style={st.dot} /> : null}</View>
                {alert.icon}
                <View style={st.copy}>
                  <Text style={[type.label, { fontFamily: unread ? font.semibold : font.regular }]}>{alert.title}</Text>
                  <Text style={type.small}>{alert.body}</Text>
                </View>
                <Text style={st.time}>{alert.time}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  section: { ...type.small, fontFamily: font.medium, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14, minHeight: 78 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  dotSpace: { width: 8, marginRight: -12, paddingTop: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.indigo },
  copy: { flex: 1 },
  time: { ...type.small, color: colors.inkMuted, fontSize: 12, marginLeft: 2 },
  coin: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center' },
  duck: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center' },
});
