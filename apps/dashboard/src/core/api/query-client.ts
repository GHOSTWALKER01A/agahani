import { QueryCache, QueryClient, isServer } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, describeError } from './client';

export function makeDashboardQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      // A first load that fails is shown in place (error states / error boundaries). A background
      // refresh that fails keeps the cached data on screen, so say so once instead of silently
      // showing stale figures. 401s are handled by the client's sign-in redirect.
      onError: (error, query) => {
        if (query.state.data === undefined) return;
        if (error instanceof ApiError && error.status === 401) return;
        toast.error(`Couldn't refresh: ${describeError(error)}`, { id: 'background-refresh' });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/**
 * One client per server request, and a single client for the whole browser session. Creating it
 * in useState would lose the cache whenever something above the provider suspends and remounts.
 */
export function getQueryClient(): QueryClient {
  if (isServer) return makeDashboardQueryClient();
  return (browserClient ??= makeDashboardQueryClient());
}
