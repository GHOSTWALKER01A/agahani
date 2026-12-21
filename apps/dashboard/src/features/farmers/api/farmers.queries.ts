import { queryOptions } from '@tanstack/react-query';
import type {
  FarmParcelItem,
  FarmerDetail,
  FarmerInsightsResult,
  FarmerListItem,
  FarmerLocationItem,
  Paginated,
} from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { farmerKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const farmerQueries = {
  /** `params` is sent as the query string as-is, so it is also the cache key. */
  list: (params: Params) =>
    queryOptions({
      queryKey: farmerKeys.list(params),
      queryFn: ({ signal }) =>
        api.get<Paginated<FarmerListItem>>(`/farmers${qs(params)}`, { signal }),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: farmerKeys.detail(id),
      queryFn: ({ signal }) => api.get<FarmerDetail>(`/farmers/${id}`, { signal }),
    }),
  insights: (id: string) =>
    queryOptions({
      queryKey: farmerKeys.insights(id),
      queryFn: ({ signal }) => api.get<FarmerInsightsResult>(`/farmers/${id}/insights`, { signal }),
    }),
  locations: (id: string) =>
    queryOptions({
      queryKey: farmerKeys.locations(id),
      queryFn: ({ signal }) =>
        api.get<FarmerLocationItem[]>(`/farmers/${id}/locations`, { signal }),
    }),
  parcels: (id: string) =>
    queryOptions({
      queryKey: farmerKeys.parcels(id),
      queryFn: ({ signal }) => api.get<FarmParcelItem[]>(`/farmers/${id}/parcels`, { signal }),
    }),
};
