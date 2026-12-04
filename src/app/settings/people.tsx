import { ManageList } from '../../components/ManageList';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';

export default function AllowFrom() {
  const { state, actions } = useBubble();
  return (
    <ManageList
      title="Allow notifications from"
      highlight="from"
      subtitle="Choose who can reach you during focus time. Changes save automatically."
      items={CONTACTS}
      selected={state.settings.allowedContactIds}
      onChange={actions.setAllowedContacts}
      search="Search contacts"
    />
  );
}
