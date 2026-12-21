import { queryOptions } from '@tanstack/react-query';
import type { SegmentSummaryResponse, WhereNextResponse } from '@agahani/shared';
import { api, qs } from '@/core/api/client';
import { insightKeys } from '@/core/api/query-keys';

export const insightQueries = {
  segments: () =>
    queryOptions({
      queryKey: insightKeys.segments(),
      queryFn: ({ signal }) => api.get<SegmentSummaryResponse>('/insights/segments', { signal }),
    }),
  /** `scenarioId` '' means the default weights. */
  whereNext: (mode: string, scenarioId: string) =>
    queryOptions({
      queryKey: insightKeys.whereNext(mode, scenarioId),
      queryFn: ({ signal }) =>
        api.get<WhereNextResponse>(`/insights/where-next${qs({ mode, scenarioId })}`, { signal }),
    }),
};
