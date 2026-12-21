'use client';

import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { toast } from 'sonner';
import type {
  FpoListItem,
  Paginated,
  ProductItem,
  ResourceTypeItem,
  SessionUser,
  StoreItem,
} from '@agahani/shared';
import { api, ApiError, describeError, qs } from './client';

export function useApi<T>(
  key: readonly unknown[],
  path: string | null,
  options?: Omit<UseQueryOptions<T, ApiError>, 'queryKey' | 'queryFn'>,
) {
  // The caller's key names the resource and the path is built from the same inputs; adding the
  // path to the key would break exact setQueryData/getQueryData lookups (e.g. ['me']). This shim
  // is replaced by typed queryOptions factories, which keep key and fetch together.
  // eslint-disable-next-line @tanstack/query/exhaustive-deps
  return useQuery<T, ApiError>({
    ...options,
    queryKey: key,
    queryFn: ({ signal }) => api.get<T>(path!, { signal }),
    // A null path always disables the query; a caller's `enabled` can only narrow that further.
    enabled: path !== null && options?.enabled !== false,
  });
}

interface MutationOptions<TRes> {
  invalidate?: readonly (readonly unknown[])[];
  success?: string | ((res: TRes) => string);
  onSuccess?: (res: TRes) => void;
  /** Return true to suppress the default error toast (e.g. when errors are mapped onto form fields). */
  onError?: (err: ApiError) => boolean | void;
}

export function useApiMutation<TBody, TRes = unknown>(
  fn: (body: TBody) => Promise<TRes>,
  opts: MutationOptions<TRes> = {},
) {
  const qc = useQueryClient();
  return useMutation<TRes, ApiError, TBody>({
    mutationFn: fn,
    onSuccess: async (res) => {
      await Promise.all(
        (opts.invalidate ?? []).map((key) => qc.invalidateQueries({ queryKey: key })),
      );
      if (opts.success)
        toast.success(typeof opts.success === 'function' ? opts.success(res) : opts.success);
      opts.onSuccess?.(res);
    },
    onError: (err) => {
      const handled = opts.onError?.(err);
      if (!handled) toast.error(describeError(err));
    },
  });
}

// ---- Shared lookups used by many screens ----
export const useSession = () =>
  useApi<SessionUser>(['me'], '/auth/me', { staleTime: 5 * 60_000, retry: false });

export const useAssignableUsers = () =>
  useApi<{ id: string; name: string; role: string }[]>(
    ['users', 'assignable'],
    '/users/assignable',
    { staleTime: 5 * 60_000 },
  );

export const useProducts = () =>
  useApi<ProductItem[]>(['products'], '/resources/products', { staleTime: 5 * 60_000 });

export const useResourceTypes = (params: Record<string, unknown> = {}) =>
  useApi<{
    items: ResourceTypeItem[];
    summary: {
      typeCount: number;
      stockValueInr: number;
      shortfallTypes: number;
      outOfStock: number;
      critical: number;
    };
  }>(['resource-types', params], `/resources/types${qs({ pageSize: 200, ...params })}`);

export const useStoresLookup = () =>
  useApi<Paginated<StoreItem>>(
    ['stores', 'lookup'],
    `/stores${qs({ pageSize: 100, sortBy: 'name', sortOrder: 'asc' })}`,
    { staleTime: 5 * 60_000 },
  );

export const useFposLookup = (search: string) =>
  useApi<Paginated<FpoListItem>>(
    ['fpos', 'lookup', search],
    `/fpos${qs({ pageSize: 8, search, sortBy: 'name', sortOrder: 'asc' })}`,
    { staleTime: 30_000 },
  );

/** Writers can change data; viewers are read-only. */
export function canWrite(user?: SessionUser) {
  return !!user && user.role !== 'VIEWER';
}
export function isAdmin(user?: SessionUser) {
  return !!user && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');
}
