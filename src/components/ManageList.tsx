// Settings lists ("Allow notifications from", "Apps that always get through") and their pickers.
// Tapping a row removes it right away with an Undo (HE #32); the picker saves on Done,
// so going Back never loses changes silently (HE #29).
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { colors, type } from '../theme';
import { Badge, Button, Check, Group, IconName, Row, Screen, SearchBox, StepHeader, Title, UndoToast } from './ui';

export interface Item {
  id: string;
  name: string;
  icon?: IconName;
}

export function ManageList({
  title,
  highlight,
  subtitle,
  items,
  selected,
  onChange,
  addLabel,
  addHref,
  search,
}: {
  title: string;
  highlight: string;
  subtitle: string;
  items: Item[];
  selected: string[];
  onChange: (ids: string[]) => void;
} & (
  | { addLabel: string; addHref: string; search?: never }
  | { addLabel?: never; addHref?: never; search: string }
)) {
  const router = useRouter();
  const [removed, setRemoved] = useState<Item | null>(null);
  const [query, setQuery] = useState('');
  const dismiss = useCallback(() => setRemoved(null), []);
  const chosen = selected.map((id) => items.find((i) => i.id === id)).filter(Boolean) as Item[];
  const shown = search ? items.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())) : chosen;

  const toggle = (item: Item) => {
    if (selected.includes(item.id)) {
      onChange(selected.filter((id) => id !== item.id));
      setRemoved(item);
    } else {
      onChange([...selected, item.id]);
      if (removed?.id === item.id) dismiss();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen footer={addHref ? <Button label={addLabel} kind="secondary" icon="plus" wide onPress={() => router.push(addHref as never)} /> : undefined}>
        <StepHeader />
        <Title title={title} highlight={highlight} subtitle={subtitle} />
        {search ? <SearchBox value={query} onChangeText={setQuery} placeholder={search} /> : null}
        {shown.length ? (
          <Group>
            {shown.map((i) => (
              <Row
                key={i.id}
                left={<Badge icon={i.icon} letter={i.icon ? undefined : i.name[0]} size={28} />}
                label={i.name}
                role={search ? 'checkbox' : 'button'}
                selected={selected.includes(i.id)}
                right={<Check on={selected.includes(i.id)} square={!!search} />}
                onPress={() => toggle(i)}
              />
            ))}
          </Group>
        ) : (
          <Text style={type.body}>{search ? 'No contacts match your search.' : `Nothing here yet. Tap “${addLabel}” to choose.`}</Text>
        )}
      </Screen>
      {removed ? (
        <UndoToast
          message={`Removed ${removed.name}`}
          onUndo={() => {
            onChange([...selected.filter((x) => x !== removed.id), removed.id]);
            setRemoved(null);
          }}
          onDismiss={dismiss}
        />
      ) : null}
    </View>
  );
}

export function Picker({
  title,
  highlight,
  subtitle,
  search,
  items,
  selected,
  onDone,
  squareChecks = false,
}: {
  title: string;
  highlight: string;
  subtitle: string;
  search: string;
  items: Item[];
  selected: string[];
  onDone: (ids: string[]) => void;
  squareChecks?: boolean;
}) {
  const router = useRouter();
  const [ids, setIds] = useState(selected);
  const [q, setQ] = useState('');
  const shown = items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const done = () => {
    onDone(ids);
    router.back();
  };
  return (
    <Screen footer={<Button label="Done" wide onPress={done} />}>
      <StepHeader />
      <Title title={title} highlight={highlight} subtitle={subtitle} />
      <SearchBox value={q} onChangeText={setQ} placeholder={search} />
      <Group>
        {shown.map((i) => {
          const on = ids.includes(i.id);
          return (
            <Row
              key={i.id}
              role="checkbox"
              selected={on}
              left={<Badge icon={i.icon} letter={i.icon ? undefined : i.name[0]} size={28} />}
              label={i.name}
              right={<Check on={on} square={squareChecks} />}
              onPress={() => setIds((x) => (on ? x.filter((y) => y !== i.id) : [...x, i.id]))}
            />
          );
        })}
      </Group>
    </Screen>
  );
}
