import { queryOptions } from '@tanstack/react-query';
import type { Paginated, RequestCounts, RequestDetail, RequestListItem } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { requestKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const requestQueries = {
  list: (params: Params) =>
    queryOptions({
      queryKey: requestKeys.list(params),
      queryFn: ({ signal }) =>
        api.get<Paginated<RequestListItem>>(`/requests${qs(params)}`, { signal }),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: requestKeys.detail(id),
      queryFn: ({ signal }) => api.get<RequestDetail>(`/requests/${id}`, { signal }),
    }),
  counts: () =>
    queryOptions({
      queryKey: requestKeys.counts(),
      queryFn: ({ signal }) => api.get<RequestCounts>('/requests/counts', { signal }),
    }),
};
