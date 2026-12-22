'use client';

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react';
import { cn } from '@/core/utils/cn';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  sortKey?: string;
  align?: 'left' | 'right';
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  sort?: { sortBy?: string; sortOrder: 'asc' | 'desc' };
  onSort?: (sortBy: string) => void;
  caption: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  error,
  empty,
  onRowClick,
  sort,
  onSort,
  caption,
}: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-ink-200 bg-white">
      <table
        className="w-full min-w-[720px] border-collapse text-left text-[14.5px]"
        aria-busy={loading || undefined}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink-200 bg-ink-50/70">
            {columns.map((c) => {
              const active = sort?.sortBy === c.sortKey;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'px-4 py-2.5 text-[13px] font-medium text-ink-600',
                    c.align === 'right' && 'text-right',
                    c.className,
                  )}
                >
                  {c.sortKey && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(c.sortKey!)}
                      className="inline-flex items-center gap-1 hover:text-ink-900"
                    >
                      {c.header}
                      {active &&
                        (sort?.sortOrder === 'asc' ? (
                          <ArrowUp className="size-3.5" aria-label="ascending" />
                        ) : (
                          <ArrowDown className="size-3.5" aria-label="descending" />
                        ))}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading && !rows?.length ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-14 text-center text-ink-500">
                <LoaderCircle className="mx-auto size-5 animate-spin" aria-label="Loading" />
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-sindoor-700">
                {error}
              </td>
            </tr>
          ) : !rows?.length ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-12 text-center">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={cn(
                  'border-b border-ink-100 last:border-0',
                  onRowClick && 'cursor-pointer hover:bg-haldi-50/60 focus-visible:bg-haldi-50',
                  loading && 'opacity-60',
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      'px-4 py-3 align-top',
                      c.align === 'right' && 'text-right',
                      c.className,
                    )}
                  >
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPage,
  noun = 'records',
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
  noun?: string;
}) {
  if (total === 0) return null;
  return (
    <nav
      aria-label="Pagination"
      className="mt-3 flex items-center justify-between text-sm text-ink-600"
    >
      <p>
        {total.toLocaleString('en-IN')} {noun}, page {page} of {totalPages}
      </p>
      <div className="flex gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-md border border-ink-300 bg-white p-1.5 hover:bg-ink-50 disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="rounded-md border border-ink-300 bg-white p-1.5 hover:bg-ink-50 disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
