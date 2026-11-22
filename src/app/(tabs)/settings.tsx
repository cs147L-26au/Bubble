// Flow 10 · Settings, as in the Figma. Log out asks first.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { Badge, Button, Chevron, Dialog, Group, Row, Title } from '../../components/ui';
import { hasPendingSync, useBubble } from '../../data/BubbleStore';
import { appName, contactName } from '../../data/sampleData';
import { colors, type } from '../../theme';

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, actions, cloud, syncing } = useBubble();
  const [logout, setLogout] = useState(false);
  const [demo, setDemo] = useState<'ask' | 'busy' | 'done' | string | null>(null);
  const s = state.settings;
  const people = s.allowedContactIds.map(contactName).join(', ') || 'No one yet';
  const apps = s.allowedAppIds.map(appName).join(', ') || 'None yet';
  const pending = hasPendingSync(state.sync);
  const syncStatus = !cloud ? 'Saved on this phone'
    : !state.user?.cloud ? 'Not signed in to sync'
    : syncing ? 'Syncing…'
    : state.sync.error ? 'Couldn’t sync'
    : pending ? 'Changes waiting to sync'
    : state.sync.lastSyncedAt ? 'Synced to your account'
    : 'Ready to sync';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top + 14, paddingBottom: TAB_BAR_SPACE }}>
      <Title big title="Settings" highlight="Settings" />
      <Section title="FOCUS SETTINGS" />
      <Group>
        <Row left={<Badge icon="grid" size={28} />} label="Change blocked apps" sub={s.blockingEnabled ? undefined : 'App blocking is off'} right={<Chevron />} onPress={() => router.push('/settings/blocked')} />
        <Row left={<Badge icon="clock" size={28} />} label="Change blocking times" right={<Chevron />} onPress={() => router.push('/settings/hours')} />
      </Group>
      <Section title="NOTIFICATION SETTINGS" />
      <Group>
        <Row left={<Badge icon="user" size={28} />} label="Allow notifications from" sub={people} right={<Chevron />} onPress={() => router.push('/settings/people')} />
        <Row left={<Badge icon="message-square" size={28} />} label="Apps that always get through" sub={apps} right={<Chevron />} onPress={() => router.push('/settings/apps')} />
      </Group>
      <Section title="MY DUCK" />
      <Group>
        <Row left={<Badge icon="home" size={28} />} label="Duck & device" right={<Chevron />} onPress={() => router.push('/settings/duck')} />
      </Group>
      <Section title="ACCOUNT" />
      <Group>
        <Row left={<Badge icon="mail" size={28} />} label={state.user?.email ?? 'you@email.com'} right={<Button label="Log out" kind="white" small onPress={() => setLogout(true)} />} />
        <Row
          left={<Badge icon={!cloud || !state.user?.cloud ? 'smartphone' : state.sync.error ? 'cloud-off' : 'cloud'} size={28} />}
          label={syncStatus}
          sub={syncText(state.sync, cloud, !!state.user?.cloud, pending, syncing)}
          right={syncing ? <ActivityIndicator color={colors.ink} /> : cloud && state.user?.cloud ? <Button label="Sync now" kind="white" small onPress={actions.syncNow} /> : undefined}
        />
      </Group>

      {cloud && state.user?.cloud ? (
        <Group>
          <Row
            left={<Badge icon="bar-chart-2" size={28} />}
            label="Add demo history"
            sub={demo === 'busy' ? 'Adding…' : demo === 'done' ? 'Added 3 weeks of sample focus and sleep' : demo && demo !== 'ask' ? demo : 'For demos: 3 weeks of sample focus and sleep'}
            onPress={() => setDemo('ask')}
          />
        </Group>
      ) : null}

      <Dialog
        visible={demo === 'ask'}
        icon="bar-chart-2"
        title="Add demo history?"
        body="This adds 3 weeks of sample focus sessions and duck sleep data to this account, so the charts have something to show."
        confirm="Add history"
        onCancel={() => setDemo(null)}
        onConfirm={async () => {
          setDemo('busy');
          const r = await actions.loadDemoHistory();
          setDemo(r.ok ? 'done' : r.error);
        }}
      />
      <Dialog
        visible={logout}
        icon="log-out"
        title="Log out of Bubble?"
        body={cloud && state.user?.cloud ? "You'll need to log in again to use Bubble. Your data stays saved in your account." : "You'll need to set up Bubble again. This clears your data on this phone."}
        confirm="Log out"
        onCancel={() => setLogout(false)}
        onConfirm={async () => {
          setLogout(false);
          await actions.signOut();
          router.replace('/(onboarding)/welcome');
        }}
      />
    </ScrollView>
  );
}

const Section = ({ title }: { title: string }) => <Text style={[type.caption, { marginBottom: 8, marginTop: 4 }]}>{title}</Text>;

function syncText(sync: { lastSyncedAt: string | null; error: string | null }, cloud: boolean, signedIn: boolean, pending: boolean, syncing: boolean) {
  if (!cloud) return 'Add Supabase keys to .env to sync across devices';
  if (!signedIn) return 'Log out and log in again to turn on sync';
  if (syncing) return pending ? 'Uploading changes to your account' : 'Checking your connection to Supabase';
  if (sync.error) return sync.error;
  if (pending) return 'Saved on this phone. Waiting to upload.';
  if (!sync.lastSyncedAt) return 'Waiting for the first sync';
  const mins = Math.round((Date.now() - new Date(sync.lastSyncedAt).getTime()) / 60000);
  return mins < 1 ? 'Last synced just now' : `Last synced ${mins} min ago`;
}
