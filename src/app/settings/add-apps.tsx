import { Picker } from '../../components/ManageList';
import { IconName } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { ESSENTIAL } from '../../data/sampleData';

export default function AddApps() {
  const { state, actions } = useBubble();
  return (
    <Picker
      title="Add apps"
      highlight="apps"
      subtitle="Which apps can always get through?"
      search="Search apps"
      items={ESSENTIAL.map((a) => ({ id: a.id, name: a.name, icon: a.icon as IconName | undefined }))}
      selected={state.settings.allowedAppIds}
      onDone={actions.setAllowedApps}
      squareChecks
    />
  );
}
