import { queryOptions } from '@tanstack/react-query';
import type { DashboardOverview, WorkspaceData } from '@agahani/shared';
import { api } from '@/core/api/client';
import { dashboardKeys } from '@/core/api/query-keys';

export const dashboardQueries = {
  overview: () =>
    queryOptions({
      queryKey: dashboardKeys.overview(),
      queryFn: ({ signal }) => api.get<DashboardOverview>('/dashboard/overview', { signal }),
    }),
  workspace: () =>
    queryOptions({
      queryKey: dashboardKeys.workspace(),
      queryFn: ({ signal }) => api.get<WorkspaceData>('/dashboard/workspace', { signal }),
    }),
};
