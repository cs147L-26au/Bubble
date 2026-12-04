import { useEffect } from 'react';
import { ManageList } from '../../components/ManageList';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';

export default function AllowFrom() {
  const { state, actions } = useBubble();
  // Pick up contacts added since setup (no prompt: only reads if access was already given).
  useEffect(() => {
    void actions.syncContacts(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ManageList
      title="Allow notifications from"
      highlight="from"
      subtitle="Choose who can reach you during focus time. Changes save automatically."
      items={state.phoneContacts ?? CONTACTS}
      selected={state.settings.allowedContactIds}
      onChange={actions.setAllowedContacts}
      search="Search contacts"
    />
  );
}
