import { useEffect } from 'react';
import { Picker } from '../../components/ManageList';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';

export default function AddPeople() {
  const { state, actions } = useBubble();
  // Pick up contacts added since setup (no prompt: only reads if access was already given).
  useEffect(() => {
    void actions.syncContacts(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Picker
      title="Add people"
      highlight="people"
      subtitle="Choose who can get through during focus time."
      search="Search contacts"
      items={state.phoneContacts ?? CONTACTS}
      selected={state.settings.allowedContactIds}
      onDone={actions.setAllowedContacts}
    />
  );
}
