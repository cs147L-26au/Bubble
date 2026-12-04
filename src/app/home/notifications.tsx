// Flow 6 · Notifications inbox, built from what actually happened (no sample alerts):
// focus blocks today, coins earned and spent, blocked-app opens, streaks, the duck's health,
// and the physical duck's battery. "New" = since you last opened this screen (saved on the phone).
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Coin, DetailHeader, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { formatDuration, formatMinute } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, type } from '../../theme';

interface Alert {
  id: string;
  at: Date;
  title: string;
  body: string;
  icon: React.ReactNode;
  open: () => void;
}

const DAY = 86_400_000;
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

function sectionOf(at: Date): 'Today' | 'Yesterday' | 'Earlier' {
  const today = startOfDay(new Date()).getTime();
  if (at.getTime() >= today) return 'Today';
  if (at.getTime() >= today - DAY) return 'Yesterday';
  return 'Earlier';
}

function timeLabel(at: Date): string {
  if (sectionOf(at) === 'Today' || sectionOf(at) === 'Yesterday') return formatMinute(at.getHours() * 60 + at.getMinutes()).replace(':00', '');
  return at.toLocaleDateString('en-US', { weekday: 'short' });
}

export default function Notifications() {
  const router = useRouter();
  const { state, today, yesterday, todaysBlocks, activeBlock, actions } = useBubble();
  const name = state.duck.name;
  // Unread = newer than the last visit. Remember this visit when leaving.
  const seenAt = useRef(state.notificationsSeenAt ? new Date(state.notificationsSeenAt).getTime() : 0).current;
  useEffect(() => () => actions.markNotificationsSeen(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const alerts = useMemo(() => {
    const out: Alert[] = [];
    const now = new Date();
    const minuteNow = now.getHours() * 60 + now.getMinutes();
    const atMinute = (m: number) => {
      const d = startOfDay(now);
      d.setMinutes(m);
      return d;
    };
    const blocked = state.settings.blockedAppIds.length;

    // Focus blocks today: the one on now, and the next one coming up.
    if (state.settings.blockingEnabled) {
      if (activeBlock) {
        out.push({
          id: `block-on-${activeBlock.id}`, at: atMinute(activeBlock.startMinute),
          title: `Focus block on until ${formatMinute(activeBlock.endMinute)}`,
          body: `${blocked} app${blocked === 1 ? '' : 's'} blocked. ${name} is watching the door.`,
          icon: <Badge icon="lock" size={36} />, open: () => router.push('/(tabs)'),
        });
      }
      const next = todaysBlocks.find((b) => b.startMinute > minuteNow);
      if (next && next.startMinute - minuteNow <= 120) {
        out.push({
          id: `block-next-${next.id}`, at: atMinute(Math.max(minuteNow, next.startMinute - 10)),
          title: `Blocking starts at ${formatMinute(next.startMinute)}`,
          body: `${formatMinute(next.startMinute)} – ${formatMinute(next.endMinute)} · ${blocked} app${blocked === 1 ? '' : 's'} will be blocked`,
          icon: <Badge icon="clock" size={36} />, open: () => router.push('/settings/hours'),
        });
      }
    }

    // Coins earned and spent (the wallet's history).
    for (const c of state.duck.coinEvents ?? []) {
      out.push({
        id: `coin-${c.id}`, at: new Date(c.at),
        title: c.amount > 0 ? `You earned ${c.amount} coin${c.amount === 1 ? '' : 's'}` : `You spent ${-c.amount} coins`,
        body: c.label,
        icon: <View style={st.coin}><Coin size={23} /></View>, open: () => router.push('/duck/wallet' as never),
      });
    }

    // Blocked apps opened during focus.
    for (const s of state.signals ?? []) {
      if (s.type !== 'blocked_app_open') continue;
      const app = appName(String(s.value?.app ?? 'a blocked app'));
      const mac = s.value?.device === 'mac';
      out.push({
        id: `open-${s.id}`, at: new Date(s.at),
        title: mac ? `Bubble closed ${app} on your Mac` : `You opened ${app} during focus`,
        body: `${name} lost a little health. Get back to it and ${name} recovers.`,
        icon: <Badge icon="grid" size={36} />, open: () => router.push('/home/focus'),
      });
    }

    // Streak (3 days or more).
    if (today.streakDays >= 3) {
      out.push({
        id: `streak-${today.streakDays}`, at: startOfDay(now),
        title: `${today.streakDays}-day streak!`, body: `${name} is doing a little dance.`,
        icon: <Badge icon="zap" size={36} />, open: () => router.push('/home/streak'),
      });
    }

    // Health: sick today, or better than yesterday.
    if (today.mood === 'sick') {
      const why = today.blockedOpens
        ? `Opened blocked apps ${today.blockedOpens}× today.`
        : state.settings.sleepTracking && today.sleepMinutes !== null && today.sleepMinutes < 360 // HE #48: only if sleep counts
          ? `Only ${formatDuration(today.sleepMinutes)} of sleep last night.`
          : 'Not much focus time lately.';
      out.push({
        id: `sick-${today.day}`, at: startOfDay(now),
        title: `${name} isn’t feeling great`, body: `${why} Tap to help ${name}.`,
        icon: <View style={st.duck}><Duck look="sick" size={23} still /></View>, open: () => router.push('/home/health'),
      });
    } else if (yesterday.mood === 'sick') {
      out.push({
        id: `better-${today.day}`, at: startOfDay(now),
        title: `${name} feels better!`, body: `Health is up to ${today.score}. Keep it going.`,
        icon: <View style={st.duck}><Duck size={23} still /></View>, open: () => router.push('/home/health'),
      });
    }

    // The physical duck's battery.
    const battery = state.device?.battery;
    if (battery !== null && battery !== undefined && battery <= 20) {
      out.push({
        id: `battery-${battery}`, at: state.device?.lastSeenAt ? new Date(state.device.lastSeenAt) : now,
        title: `${name}’s battery is low (${battery}%)`, body: 'Charge your duck so it can keep watch.',
        icon: <Badge icon="battery" size={36} bg={colors.card} />, open: () => router.push('/settings/duck'),
      });
    }

    const weekAgo = now.getTime() - 7 * DAY;
    return out.filter((a) => a.at.getTime() >= weekAgo && a.at.getTime() <= now.getTime() + 60_000).sort((a, b) => b.at.getTime() - a.at.getTime());
  }, [state, today, yesterday, todaysBlocks, activeBlock, name, router]);

  const sections = (['Today', 'Yesterday', 'Earlier'] as const).filter((sec) => alerts.some((a) => sectionOf(a.at) === sec));

  return (
    <Screen>
      <DetailHeader title="Notifications" />
      {alerts.length === 0 ? (
        <View style={st.empty}>
          <View style={st.duckBig}><Duck size={64} still /></View>
          <Text style={[type.h2, { textAlign: 'center', marginTop: 14 }]}>All quiet</Text>
          <Text style={[type.small, { textAlign: 'center', marginTop: 6 }]}>Focus blocks, coins and news about {name} show up here.</Text>
        </View>
      ) : null}
      {sections.map((section) => (
        <View key={section}>
          <Text style={st.section}>{section}</Text>
          {alerts.filter((a) => sectionOf(a.at) === section).map((alert, index, items) => {
            const unread = alert.at.getTime() > seenAt;
            return (
              <Pressable
                key={alert.id}
                accessibilityRole="button"
                accessibilityLabel={`${unread ? 'Unread. ' : ''}${alert.title}. ${alert.body}. ${timeLabel(alert.at)}`}
                onPress={alert.open}
                style={({ pressed }) => [st.row, index < items.length - 1 && st.divider, pressed && { backgroundColor: colors.card }]}
              >
                <View style={st.dotSpace}>{unread ? <View style={st.dot} /> : null}</View>
                {alert.icon}
                <View style={st.copy}>
                  <Text style={[type.label, { fontFamily: unread ? font.semibold : font.regular }]}>{alert.title}</Text>
                  <Text style={type.small}>{alert.body}</Text>
                </View>
                <Text style={st.time}>{timeLabel(alert.at)}</Text>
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
  empty: { alignItems: 'center', paddingTop: 60 },
  duckBig: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center' },
});
