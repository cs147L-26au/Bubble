import { Picker } from '../../components/ManageList';
import { useBubble } from '../../data/BubbleStore';
import { CONTACTS } from '../../data/sampleData';

export default function AddPeople() {
  const { state, actions } = useBubble();
  return (
    <Picker
      title="Add people"
      highlight="people"
      subtitle="Choose who can get through during focus time."
      search="Search contacts"
      items={CONTACTS}
      selected={state.settings.allowedContactIds}
      onDone={actions.setAllowedContacts}
    />
  );
}
