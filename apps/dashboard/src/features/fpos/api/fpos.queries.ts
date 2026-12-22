import { queryOptions } from '@tanstack/react-query';
import type { FpoDetail, FpoListItem, FpoQualitySummary, Paginated } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { fpoKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const fpoQueries = {
  /** `params` is sent as the query string as-is, so it is also the cache key. */
  list: (params: Params) =>
    queryOptions({
      queryKey: fpoKeys.list(params),
      queryFn: ({ signal }) => api.get<Paginated<FpoListItem>>(`/fpos${qs(params)}`, { signal }),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: fpoKeys.detail(id),
      queryFn: ({ signal }) => api.get<FpoDetail>(`/fpos/${id}`, { signal }),
    }),
  quality: (id: string) =>
    queryOptions({
      queryKey: fpoKeys.quality(id),
      queryFn: ({ signal }) => api.get<FpoQualitySummary>(`/fpos/${id}/quality`, { signal }),
    }),
};
