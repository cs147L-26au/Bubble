// Settings · Notifications (S11 in the Figma): five switches, saved with the rest of the settings.
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, DetailHeader, Group, Note, Row, Screen, Toggle } from '../../components/ui';
import { notificationPermission, onPhone, Permission } from '../../data/device';
import { useBubble } from '../../data/BubbleStore';
import { NOTIFICATION_DEFAULTS } from '../../data/storage';

const ROWS: { key: string; label: (duck: string) => string; sub: (duck: string) => string; icon: 'clock' | 'heart' | 'award' | 'zap' | 'bar-chart-2' }[] = [
  { key: 'beforeBlockedHours', label: () => 'Before blocked hours', sub: () => 'A reminder 10 minutes before blocking starts', icon: 'clock' },
  { key: 'duckHealth', label: (duck) => `${duck}’s health`, sub: (duck) => `When ${duck} gets sick or feels better`, icon: 'heart' },
  { key: 'coinsEarned', label: () => 'Coins earned', sub: () => 'When you keep your blocked hours', icon: 'award' },
  { key: 'streak', label: () => 'Streak', sub: () => 'An evening nudge if your streak is at risk', icon: 'zap' },
  { key: 'weeklyRecap', label: () => 'Weekly recap', sub: (duck) => `A Sunday summary of your week with ${duck}`, icon: 'bar-chart-2' },
];

export default function Notifications() {
  const { state, actions } = useBubble();
  const duck = state.duck.name;
  const prefs = { ...NOTIFICATION_DEFAULTS, ...(state.settings.notificationPrefs ?? {}) };
  const [permission, setPermission] = useState<Permission>('granted');
  useEffect(() => {
    void notificationPermission().then(setPermission);
  }, []);
  return (
    <Screen>
      <DetailHeader title="Notifications" />
      {onPhone && permission !== 'granted' ? (
        <View style={{ gap: 10, marginBottom: 14, alignItems: 'flex-start' }}>
          <Note icon="bell">Notifications are off for Bubble on this phone, so these reminders can’t reach you yet.</Note>
          <Button
            label={permission === 'denied' ? 'Open iOS Settings' : 'Turn on notifications'}
            small
            onPress={async () => {
              if (permission === 'denied') void Linking.openSettings().catch(() => {});
              else setPermission(await actions.allowNotifications());
            }}
          />
        </View>
      ) : null}
      <Group>
        {ROWS.map((r) => (
          <Row
            key={r.key}
            left={<Badge icon={r.icon} size={32} />}
            label={r.label(duck)}
            sub={r.sub(duck)}
            right={<Toggle value={!!prefs[r.key]} label={r.label(duck)} onChange={(v) => actions.setNotificationPref(r.key, v)} />}
          />
        ))}
      </Group>
    </Screen>
  );
}
