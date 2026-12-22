import { queryOptions, useQuery } from '@tanstack/react-query';
import type { Paginated, StoreItem } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { storeKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const storeQueries = {
  list: (params: Params) =>
    queryOptions({
      queryKey: storeKeys.list(params),
      queryFn: ({ signal }) => api.get<Paginated<StoreItem>>(`/stores${qs(params)}`, { signal }),
    }),
  /** Every store, for pickers and labels. */
  lookup: () =>
    queryOptions({
      queryKey: storeKeys.lookup(),
      queryFn: ({ signal }) =>
        api.get<Paginated<StoreItem>>(
          `/stores${qs({ pageSize: 100, sortBy: 'name', sortOrder: 'asc' })}`,
          { signal },
        ),
      staleTime: 5 * 60_000,
    }),
};

export const useStoresLookup = () => useQuery(storeQueries.lookup());
