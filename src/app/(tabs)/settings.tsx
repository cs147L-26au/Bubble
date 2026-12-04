// Flow 10 · Settings (S1 in the Figma): BLOCKING / WHO GETS THROUGH / MY DUCK / YOU.
// The Blocking switch asks before it turns off (Turning it off lowers the duck's health),
// and the account rows (log out, delete, sync) now live on S9 · Account.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { Badge, Chevron, Dialog, Group, Row, SectionLabel, Title, Toggle } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { DAY_NAME, formatMinute } from '../../data/format';
import { appName, contactName } from '../../data/sampleData';
import { DayOfWeek, FocusBlock } from '../../data/types';
import { colors } from '../../theme';

/** The first block that starts after now, looking a week ahead. */
function nextStart(blocks: FocusBlock[], now = new Date()): { minute: number; when: string } | null {
  const today = now.getDay();
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  for (let offset = 0; offset < 7; offset++) {
    const day = ((today + offset) % 7) as DayOfWeek;
    const later = blocks
      .filter((b) => b.days.includes(day) && (offset > 0 || b.startMinute > nowMinute))
      .sort((a, b) => a.startMinute - b.startMinute);
    if (later.length) {
      const when = offset === 0 ? '' : offset === 1 ? ' tomorrow' : ` ${DAY_NAME[day]}`;
      return { minute: later[0].startMinute, when };
    }
  }
  return null;
}

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, activeBlock, nextBlock, actions } = useBubble();
  const [askOff, setAskOff] = useState(false);
  const s = state.settings;
  const duck = state.duck.name;
  const people = s.allowedContactIds.map(contactName).join(', ') || 'No one yet';
  const apps = s.allowedAppIds.map(appName).join(', ') || 'None yet';
  const later = nextStart(s.focusBlocks);
  const blockingLine = s.blockingEnabled
    ? activeBlock
      ? `On · until ${formatMinute(activeBlock.endMinute)}`
      : nextBlock
        ? `On · next block at ${formatMinute(nextBlock.startMinute)}`
        : 'On · no blocks left today'
    : later
      ? `Off · back on${later.when} at ${formatMinute(later.minute)}`
      : 'Off · no hours set';
  const offCount = s.blockedAppIds.length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top + 14, paddingBottom: TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
      <Title big title="Settings" highlight="Settings" />

      <SectionLabel>BLOCKING</SectionLabel>
      <Group>
        <Row
          left={<Badge icon="lock" size={32} />}
          label="Blocking"
          sub={blockingLine}
          right={<Toggle value={s.blockingEnabled} label="Blocking" onChange={(on) => (on ? actions.setBlockingEnabled(true) : setAskOff(true))} />}
        />
        <Row left={<Badge icon="grid" size={32} />} label="Blocked apps" right={<Chevron />} onPress={() => router.push('/settings/blocked')} />
        <Row left={<Badge icon="clock" size={32} />} label="Blocked hours" right={<Chevron />} onPress={() => router.push('/settings/hours')} />
        <Row left={<Badge icon="smartphone" size={32} />} label="Block apps on this iPhone" sub="One-time Shortcuts setup" right={<Chevron />} onPress={() => router.push('/settings/block-phone')} />
        <Row left={<Badge icon="monitor" size={32} />} label="Computer apps" sub="Choose what counts as focus" right={<Chevron />} onPress={() => router.push('/settings/computer' as never)} />
      </Group>

      <SectionLabel>WHO GETS THROUGH</SectionLabel>
      <Group>
        <Row left={<Badge icon="bell" size={32} />} label="Allow notifications from" sub={people} right={<Chevron />} onPress={() => router.push('/settings/people')} />
        <Row left={<Badge icon="message-square" size={32} />} label="Apps that always get through" sub={apps} right={<Chevron />} onPress={() => router.push('/settings/apps')} />
      </Group>

      <SectionLabel>MY DUCK</SectionLabel>
      <Group>
        <Row left={<Badge icon="circle" size={32} />} label={duck} sub="Duck’s name" right={<Chevron />} onPress={() => router.push('/settings/name')} />
        <Row left={<Badge icon="bluetooth" size={32} />} label="Duck & device" right={<Chevron />} onPress={() => router.push('/settings/duck')} />
      </Group>

      <SectionLabel>YOU</SectionLabel>
      <Group>
        <Row left={<Badge icon="user" size={32} />} label="Account" sub={state.user?.email ?? 'you@email.com'} right={<Chevron />} onPress={() => router.push('/settings/account')} />
        <Row left={<Badge icon="bell" size={32} />} label="Notifications" right={<Chevron />} onPress={() => router.push('/settings/notifications')} />
      </Group>

      <Dialog
        visible={askOff}
        icon="lock"
        title="Turn off blocking?"
        body={`${offCount ? `Your ${offCount} apps` : 'Your blocked apps'} will open right away. Using them during your blocked hours lowers ${duck}’s health.`}
        cancel="Keep blocking"
        confirm="Turn off"
        confirmDanger
        onCancel={() => setAskOff(false)}
        onConfirm={() => {
          setAskOff(false);
          actions.setBlockingEnabled(false);
        }}
      />
    </ScrollView>
  );
}
