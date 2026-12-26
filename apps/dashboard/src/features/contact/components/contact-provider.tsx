'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { ContactRef } from '@agahani/shared';
import { CallPanel } from './call-panel';
import { MessageSheet } from './message-sheet';

export type ContactTarget = ContactRef & { name: string };

interface ContactActions {
  call: (target: ContactTarget) => void;
  message: (target: ContactTarget) => void;
}

const ContactContext = createContext<ContactActions | null>(null);

/** Lets any row call or message a person. */
export function useContact(): ContactActions {
  const actions = useContext(ContactContext);
  if (!actions) throw new Error('useContact needs a ContactProvider above it');
  return actions;
}

/**
 * Holds the one open message and the one running call. It sits in the app layout, above every
 * screen, so a call goes on while the person opens other pages, such as the farmer's profile.
 */
export function ContactProvider({ children }: { children: ReactNode }) {
  const [messageTo, setMessageTo] = useState<ContactTarget | null>(null);
  const [callTo, setCallTo] = useState<ContactTarget | null>(null);
  const [inCall, setInCall] = useState(false);

  const call = (target: ContactTarget) => {
    if (inCall) toast.info('You are on a call. End it before you call someone else.');
    else setCallTo(target);
  };

  return (
    <ContactContext.Provider value={{ call, message: setMessageTo }}>
      {children}
      {messageTo && (
        <MessageSheet key={messageTo.id} target={messageTo} onClose={() => setMessageTo(null)} />
      )}
      {callTo && (
        <CallPanel
          key={callTo.id}
          target={callTo}
          onActiveChange={setInCall}
          onClose={() => setCallTo(null)}
        />
      )}
    </ContactContext.Provider>
  );
}
