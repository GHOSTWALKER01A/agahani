import { queryOptions, useQuery } from '@tanstack/react-query';
import type { UserSummary } from '@agahani/shared';
import { api } from '@/core/api/client';
import { userKeys } from '@/core/api/query-keys';

export interface AssignableUser {
  id: string;
  name: string;
  role: string;
}

export const userQueries = {
  list: () =>
    queryOptions({
      queryKey: userKeys.list(),
      queryFn: ({ signal }) => api.get<UserSummary[]>('/users', { signal }),
    }),
  assignable: () =>
    queryOptions({
      queryKey: userKeys.assignable(),
      queryFn: ({ signal }) => api.get<AssignableUser[]>('/users/assignable', { signal }),
      staleTime: 5 * 60_000,
    }),
};

export const useAssignableUsers = () => useQuery(userQueries.assignable());
