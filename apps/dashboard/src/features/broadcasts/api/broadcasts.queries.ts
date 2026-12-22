import { queryOptions } from '@tanstack/react-query';
import type {
  BroadcastItem,
  BroadcastPreviewResult,
  BroadcastRecipientItem,
  InboundMessageItem,
  Paginated,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { broadcastKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const broadcastQueries = {
  list: (page: number) =>
    queryOptions({
      queryKey: broadcastKeys.list(page),
      queryFn: ({ signal }) =>
        api.get<Paginated<BroadcastItem>>(`/broadcasts${qs({ page, pageSize: 20 })}`, { signal }),
    }),
  recipients: (id: string) =>
    queryOptions({
      queryKey: broadcastKeys.recipients(id),
      queryFn: ({ signal }) =>
        api.get<BroadcastRecipientItem[]>(`/broadcasts/${id}/recipients`, { signal }),
    }),
  inbound: () =>
    queryOptions({
      queryKey: broadcastKeys.inbound(),
      queryFn: ({ signal }) => api.get<InboundMessageItem[]>('/inbound-messages', { signal }),
    }),
  /** Audience preview: a read the API serves as POST. Keyed on the full request body. */
  preview: (body: Params) =>
    queryOptions({
      queryKey: broadcastKeys.preview(body),
      queryFn: () => api.post<BroadcastPreviewResult>('/broadcasts/preview', body),
      staleTime: 30_000,
    }),
};
