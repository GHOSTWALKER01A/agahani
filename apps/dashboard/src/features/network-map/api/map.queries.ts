import { queryOptions } from '@tanstack/react-query';
import type { MapFeaturesResponse } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { mapKeys } from '@/core/api/query-keys';

type Params = Readonly<Record<string, unknown>>;

export const mapQueries = {
  /** Params (bbox, zoom and filters) are sent as the query string, so they are also the key. */
  features: (params: Params) =>
    queryOptions({
      queryKey: mapKeys.features(params),
      queryFn: ({ signal }) =>
        api.get<MapFeaturesResponse>(`/map/features${qs(params)}`, { signal }),
    }),
};
