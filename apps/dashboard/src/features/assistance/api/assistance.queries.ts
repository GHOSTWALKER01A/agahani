import { queryOptions } from '@tanstack/react-query';
import type {
  AssistanceDetail,
  AssistanceListItem,
  AssistanceSummary,
  Paginated,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { assistanceKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const assistanceQueries = {
  list: (params: Params) =>
    queryOptions({
      queryKey: assistanceKeys.list(params),
      queryFn: ({ signal }) =>
        api.get<Paginated<AssistanceListItem>>(`/assistance${qs(params)}`, { signal }),
    }),
  summary: (filters: Params) =>
    queryOptions({
      queryKey: assistanceKeys.summary(filters),
      queryFn: ({ signal }) =>
        api.get<AssistanceSummary>(`/assistance/summary${qs(filters)}`, { signal }),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: assistanceKeys.detail(id),
      queryFn: ({ signal }) => api.get<AssistanceDetail>(`/assistance/${id}`, { signal }),
    }),
};
