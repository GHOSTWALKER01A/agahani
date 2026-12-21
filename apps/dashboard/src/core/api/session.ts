'use client';

import { queryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { SessionUser } from '@agahani/shared';
import { api } from './client';
import { sessionKeys } from './query-keys';

export const sessionQueries = {
  me: () =>
    queryOptions({
      queryKey: sessionKeys.me(),
      queryFn: ({ signal }) => api.get<SessionUser>('/auth/me', { signal }),
      staleTime: 5 * 60_000,
      // A 401 means "signed out"; retrying would only delay the redirect.
      retry: false,
    }),
};

export const useSession = () => useQuery(sessionQueries.me());

/**
 * The signed-in person, never undefined: suspends until the session has loaded. AppShell's
 * session gate loads it before any screen renders, so inside the dashboard this returns at once.
 */
export function useSessionUser(): SessionUser {
  return useSuspenseQuery(sessionQueries.me()).data;
}

/** Writers can change data; viewers are read-only. */
export function canWrite(user?: SessionUser) {
  return !!user && user.role !== 'VIEWER';
}
export function isAdmin(user?: SessionUser) {
  return !!user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');
}
