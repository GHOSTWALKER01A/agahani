'use client';

import type { SyntheticEvent } from 'react';
import { MessageSquare, Phone } from 'lucide-react';
import { useContact, type ContactTarget } from './contact-provider';

const iconButton =
  'inline-flex size-9 items-center justify-center rounded-md border border-ink-200 bg-white text-neel-800 transition-colors hover:border-neel-300 hover:bg-neel-50';

// Rows open the record on click and on Enter; these buttons must not do that too.
const keepFromRow = (e: SyntheticEvent) => e.stopPropagation();

/** Call and message icons for one table row. */
export function ContactButtons({ target }: { target: ContactTarget }) {
  const { call, message } = useContact();
  return (
    <span className="inline-flex gap-1.5" onClick={keepFromRow} onKeyDown={keepFromRow}>
      <button
        type="button"
        className={iconButton}
        aria-label={`Call ${target.name}`}
        title="Call"
        onClick={() => call(target)}
      >
        <Phone className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={iconButton}
        aria-label={`Message ${target.name}`}
        title="SMS or WhatsApp"
        onClick={() => message(target)}
      >
        <MessageSquare className="size-4" aria-hidden />
      </button>
    </span>
  );
}
