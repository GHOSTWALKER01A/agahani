'use client';

import {
  useMutation,
  useQueryClient,
  type MutationKey,
  type QueryKey,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { describeError } from './client';

export { canWrite, isAdmin, sessionQueries, useSession, useSessionUser } from './session';

/*
 * Reads go through the typed `queryOptions` factories in features/<domain>/api (keys from
 * ./query-keys), e.g. useQuery(farmerQueries.detail(id)). Writes use useApiMutation below with a
 * `writes` set from ./invalidation, so every screen showing the changed data refreshes.
 */

interface MutationOptions<TRes> {
  /** Keys to refresh on success: build them with the key factories or a `writes` set. */
  invalidate?: readonly QueryKey[];
  success?: string | ((res: TRes) => string);
  onSuccess?: (res: TRes) => void;
  /** Return true to suppress the default error toast (e.g. when errors are mapped onto form fields). */
  onError?: (err: Error) => boolean | void;
  mutationKey?: MutationKey;
}

/** useMutation with the dashboard's conventions: refresh `invalidate`, then toast the outcome. */
export function useApiMutation<TBody, TRes = unknown>(
  fn: (body: TBody) => Promise<TRes>,
  opts: MutationOptions<TRes> = {},
) {
  const qc = useQueryClient();
  return useMutation<TRes, Error, TBody>({
    mutationKey: opts.mutationKey,
    mutationFn: fn,
    onSuccess: async (res) => {
      // Awaited so the mutation stays pending until the screens showing this data have refetched.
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
