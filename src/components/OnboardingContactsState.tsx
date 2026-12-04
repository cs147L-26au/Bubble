import { createContext, useContext, useState, type ReactNode } from 'react';

type Access = 'asking' | 'loading' | 'granted' | 'denied';

const ContactsState = createContext<{
  access: Access;
  setAccess: (access: Access) => void;
  query: string;
  setQuery: (query: string) => void;
} | null>(null);

export function OnboardingContactsProvider({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<Access>('asking');
  const [query, setQuery] = useState('');

  return <ContactsState.Provider value={{ access, setAccess, query, setQuery }}>{children}</ContactsState.Provider>;
}

export function useOnboardingContacts() {
  const state = useContext(ContactsState);
  if (!state) throw new Error('Contact selection is outside the onboarding stack.');
  return state;
}
