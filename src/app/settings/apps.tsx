import { ManageList } from '../../components/ManageList';
import { IconName } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { ESSENTIAL } from '../../data/sampleData';

export default function AppsThrough() {
  const { state, actions } = useBubble();
  return (
    <ManageList
      title="Apps that always get through"
      highlight="through"
      subtitle="These apps can notify you during focus time. Tap to remove an app."
      items={ESSENTIAL.map((a) => ({ id: a.id, name: a.name, icon: a.icon as IconName | undefined }))}
      selected={state.settings.allowedAppIds}
      onChange={actions.setAllowedApps}
      addLabel="Add apps"
      addHref="/settings/add-apps"
    />
  );
}
