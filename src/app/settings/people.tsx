import { ManageList } from '../../components/ManageList';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';

export default function AllowFrom() {
  const { state, actions } = useBubble();
  return (
    <ManageList
      title="Allow notifications from"
      highlight="from"
      subtitle="These people can reach you during focus time. Tap to remove someone."
      items={state.phoneContacts ?? CONTACTS}
      selected={state.settings.allowedContactIds}
      onChange={actions.setAllowedContacts}
      addLabel="Add people"
      addHref="/settings/add-people"
    />
  );
}
