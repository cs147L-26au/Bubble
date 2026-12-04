// Settings · Account (S9 in the Figma): profile rows, log out, delete account.
// The sync card is ours, not in the Figma: it is the one screen where account/sync state fits.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { Badge, Button, Chevron, DetailHeader, Dialog, Group, Row, Screen, SectionLabel } from '../../components/ui';
import { hasPendingSync, useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

/** "Last changed in October", from the profile's password date. */
function lastChanged(iso: string | undefined, fallback: string | undefined): string {
  const raw = iso ?? fallback;
  if (!raw) return 'Last changed recently';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Last changed recently';
  const now = new Date();
  const months = Math.max(0, (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth());
  if (months === 0) return 'Last changed this month';
  if (months === 1) return 'Last changed last month';
  return `Last changed in ${d.toLocaleString('en-US', { month: 'long' })}`;
}

export default function Account() {
  const router = useRouter();
  const { state, actions, cloud, syncing } = useBubble();
  const [logout, setLogout] = useState(false);
  const [erase, setErase] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [demo, setDemo] = useState<'ask' | 'busy' | 'done' | string | null>(null);
  const user = state.user;
  const pending = hasPendingSync(state.sync);
  const syncStatus = !cloud || !user?.cloud
    ? 'Saved on this phone'
    : syncing
      ? 'Syncing…'
      : state.sync.error
        ? 'Couldn’t sync'
        : pending
          ? 'Changes waiting to sync'
          : state.sync.lastSyncedAt
            ? 'Synced to your account'
            : 'Ready to sync';

  return (
    <Screen
      footer={
        <>
          <Button label="Log out" kind="secondary" wide onPress={() => setLogout(true)} />
          <Button label="Delete account" kind="danger" onPress={() => setErase(true)} />
        </>
      }
    >
      <DetailHeader title="Account" />
      {deleteError ? <Text style={[type.small, { color: colors.danger, marginBottom: 12 }]}>{deleteError}</Text> : null}
      <SectionLabel style={{ marginTop: 0 }}>PROFILE</SectionLabel>
      <Group>
        <Row left={<Badge icon="user" size={32} />} label="Name" sub={user?.name ?? 'You'} />
        <Row left={<Badge icon="mail" size={32} />} label="Email" sub={user?.email ?? 'you@email.com'} />
        <Row
          left={<Badge icon="lock" size={32} />}
          label="Password"
          sub={lastChanged(user?.passwordChangedAt, user?.createdAt)}
          right={<Chevron />}
          onPress={() => router.push('/settings/password')}
        />
      </Group>

      <SectionLabel>SYNC</SectionLabel>
      <Group>
        <Row
          left={<Badge icon={!user?.cloud ? 'smartphone' : state.sync.error ? 'cloud-off' : 'cloud'} size={32} />}
          label={syncStatus}
          sub={syncText(state.sync, cloud, !!user?.cloud, pending, syncing)}
          right={syncing ? <ActivityIndicator color={colors.ink} /> : cloud && user?.cloud ? <Button label="Sync now" kind="white" small onPress={actions.syncNow} /> : undefined}
        />
        {cloud && user?.cloud ? (
          <Row
            left={<Badge icon="bar-chart-2" size={32} />}
            label="Add demo history"
            sub={demo === 'busy' ? 'Adding…' : demo === 'done' ? 'Added 3 weeks of sample focus and sleep' : demo && demo !== 'ask' ? demo : 'For demos: 3 weeks of sample focus and sleep'}
            onPress={() => setDemo('ask')}
          />
        ) : null}
      </Group>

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
        title="Log out of bubble?"
        body={
          cloud && user?.cloud
            ? "You'll need to log in again to use bubble. Your data stays saved in your account."
            : "You'll need to set up bubble again. This clears your data on this phone."
        }
        confirm="Log out"
        confirmDanger={!(cloud && user?.cloud)}
        onCancel={() => setLogout(false)}
        onConfirm={async () => {
          setLogout(false);
          await actions.signOut();
          router.replace('/(onboarding)/welcome');
        }}
      />

      <Dialog
        visible={erase}
        icon="trash-2"
        title="Delete your account?"
        body="This permanently deletes your account, Pip’s history and your coins, and unpairs your duck. You can’t undo this."
        cancel="Keep account"
        confirm="Delete"
        confirmDanger
        onCancel={() => setErase(false)}
        onConfirm={async () => {
          // Deletes the Supabase account and everything in it (delete-account Edge Function), then this phone.
          setErase(false);
          const r = await actions.deleteAccount();
          if (!r.ok) return setDeleteError(r.error);
          router.replace('/(onboarding)/welcome');
        }}
      />
    </Screen>
  );
}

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
