// C1b · Add an app (Flow 3). The apps you can add besides the seven tiles on the
// picker. Saving updates only the apps shown in this picker.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import AppIcon from '../../components/AppIcon';
import { Button, Check, Group, Row, Screen, SearchBox, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { EXTRA_BLOCKABLE } from '../../data/sampleData';

export default function AddApp() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [search, setSearch] = useState('');
  const extraIds = EXTRA_BLOCKABLE.map((a) => a.id);
  const saved = state.settings.blockedAppIds.filter((id) => extraIds.includes(id));
  const [selected, setSelected] = useState<string[]>(saved);
  const apps = EXTRA_BLOCKABLE.filter((a) => a.name.toLowerCase().includes(search.trim().toLowerCase()));

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const add = () => {
    const ids = [...state.settings.blockedAppIds.filter((id) => !extraIds.includes(id)), ...selected];
    actions.setBlockedApps(ids, ids.length > 0);
    router.back();
  };

  return (
    <Screen footer={<Button label={saved.length > 0 ? 'Save apps' : selected.length === 1 ? 'Add 1 app' : `Add ${selected.length} apps`} disabled={saved.length === 0 && selected.length === 0} onPress={add} />}>
      <StepHeader />
      <Title title="Add an app" subtitle="Which other apps pull you away?" />
      <SearchBox value={search} onChangeText={setSearch} placeholder="Search apps" />
      <Group>
        {apps.map((app) => {
          const on = selected.includes(app.id);
          return <Row key={app.id} left={<AppIcon id={app.id} size={34} />} label={app.name} right={<Check on={on} square />} role="checkbox" selected={on} onPress={() => toggle(app.id)} />;
        })}
      </Group>
    </Screen>
  );
}
