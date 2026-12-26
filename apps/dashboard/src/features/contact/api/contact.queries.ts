import { queryOptions } from '@tanstack/react-query';
import type { ContactOptions, ContactRef } from '@agahani/shared';
import { api } from '@/core/api/client';
import { contactKeys } from '@/core/api/query-keys';

export const contactQueries = {
  /** How this person may be reached right now: consent, opt-outs and what the server can send. */
  options: ({ party, id }: ContactRef) =>
    queryOptions({
      queryKey: contactKeys.options(party, id),
      queryFn: ({ signal }) =>
        api.get<ContactOptions>(`/contact/${party}/${encodeURIComponent(id)}`, { signal }),
      staleTime: 0,
    }),
};
