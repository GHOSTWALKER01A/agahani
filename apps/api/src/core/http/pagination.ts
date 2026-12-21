import type { Paginated, PaginationQuery } from '@agahani/shared';

export function paginate<T>(
  items: T[],
  total: number,
  q: Pick<PaginationQuery, 'page' | 'pageSize'>,
): Paginated<T> {
  return {
    items,
    total,
    page: q.page,
    pageSize: q.pageSize,
    totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  };
}

export function skipTake(q: Pick<PaginationQuery, 'page' | 'pageSize'>) {
  return { skip: (q.page - 1) * q.pageSize, take: q.pageSize };
}

/** Only allow sorting on known columns; fall back to createdAt. */
export function orderBy<K extends string>(
  allowed: readonly K[],
  sortBy: string | undefined,
  sortOrder: 'asc' | 'desc',
  fallback: K = 'createdAt' as K,
) {
  const key = (allowed as readonly string[]).includes(sortBy ?? '') ? (sortBy as K) : fallback;
  return { [key]: sortOrder } as Record<K, 'asc' | 'desc'>;
}

export const toDec = (v: number | undefined | null) => (v === undefined ? undefined : v);
