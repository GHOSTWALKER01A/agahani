'use client';

import type { ContactEvent } from '@agahani/shared';
import { useNow } from '@/core/hooks/use-now';
import { timeAgo } from '@/core/utils/format';

/** What colleagues did lately, so that nobody contacts the same person twice for the same thing. */
export function RecentContact({ events }: { events: ContactEvent[] }) {
  const now = useNow();
  if (!events.length) return null;
  return (
    <ul aria-label="Recent contact" className="space-y-0.5 text-sm text-ink-500">
      {events.map((e) => (
        <li key={e.kind + e.at}>
          {e.by ?? 'A former colleague'}{' '}
          {e.kind === 'MESSAGE' ? 'sent a message' : e.answered ? 'called' : 'called, no answer'},{' '}
          {timeAgo(e.at, now)}
        </li>
      ))}
    </ul>
  );
}
