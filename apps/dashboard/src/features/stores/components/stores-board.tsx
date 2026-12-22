'use client';

import { useState } from 'react';
import { STATE_NAME, formatNumber, humanize, type StoreItem } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Select } from '@/shared/components/ui/input';
import { EmptyState, SearchInput } from '@/shared/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { isAdmin, useSession } from '@/core/api/queries';
import { formatDate } from '@/core/utils/format';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { useUrlFilters } from '@/core/router/url-state';
import { StoreForm } from './store-form';
import { storeQueries } from '@/features/stores/api/stores.queries';
import { useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

const DEFAULTS = { search: '', status: '', type: '', stateCode: '', page: '1' };

function StoresContent() {
  const { data: user } = useSession();
  // Controls follow `f`; the list follows `applied`, so a filter change keeps the current rows
  // (dimmed) until the new page has loaded.
  const [f, set, { applied, isPending }] = useUrlFilters(DEFAULTS);
  const [editing, setEditing] = useState<StoreItem | null | undefined>(undefined);
  const { data, isFetching } = useSuspenseQuery(
    storeQueries.list({ ...applied, pageSize: 25, sortBy: 'status', sortOrder: 'asc' }),
  );
  const admin = isAdmin(user);

  const columns: Column<StoreItem>[] = [
    {
      key: 'name',
      header: 'Store',
      cell: (r) => (
        <span>
          <span className="font-medium text-ink-900">{r.name}</span>
          <span className="block text-[13px] text-ink-500">
            {r.code}, {humanize(r.type)}
          </span>
        </span>
      ),
    },
    {
      key: 'where',
      header: 'Location',
      cell: (r) => (
        <span>
          {[r.locality, r.city].filter(Boolean).join(', ')}
          <span className="block text-[13px] text-ink-500">
            {r.district}, {STATE_NAME[r.stateCode]}
          </span>
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'opened',
      header: 'Opened',
      cell: (r) => (r.openedOn ? formatDate(r.openedOn) : <span className="text-ink-400">—</span>),
    },
    {
      key: 'manager',
      header: 'Manager',
      cell: (r) =>
        r.managerName ? (
          <span>
            {r.managerName}
            {r.managerPhone && (
              <span className="block text-[13px] text-ink-500">{r.managerPhone}</span>
            )}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'size',
      header: 'Capacity',
      align: 'right',
      cell: (r) =>
        r.monthlyCapacityKg ? (
          `${formatNumber(r.monthlyCapacityKg)} kg/month`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Stores"
        description="Agahani’s retail stores, counters, milling units and warehouses, starting with the Kadma–Sonari corridor in Jamshedpur."
        actions={admin && <Button onClick={() => setEditing(null)}>Add store</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput
          label="Search stores"
          value={f.search}
          onChange={(search) => set({ search })}
          placeholder="Name, code, locality or city"
        />
        <div className="w-44">
          <Select
            aria-label="Status"
            options={OPT.storeStatus}
            placeholder="Any status"
            value={f.status}
            onChange={(e) => set({ status: e.target.value })}
          />
        </div>
        <div className="w-48">
          <Select
            aria-label="Type"
            options={OPT.storeType}
            placeholder="Any type"
            value={f.type}
            onChange={(e) => set({ type: e.target.value })}
          />
        </div>
        <div className="w-44">
          <Select
            aria-label="State"
            options={STATE_OPTIONS}
            placeholder="All states"
            value={f.stateCode}
            onChange={(e) => set({ stateCode: e.target.value })}
          />
        </div>
      </div>
      <DataTable
        caption="Stores"
        columns={columns}
        rows={data.items}
        rowKey={(r) => r.id}
        loading={isPending || isFetching}
        onRowClick={admin ? (r) => setEditing(r) : undefined}
        empty={
          <EmptyState
            title="No stores yet"
            body="Add the Kadma flagship first; it will appear on the home map."
            action={admin && <Button onClick={() => setEditing(null)}>Add store</Button>}
          />
        }
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        onPage={(p) => set({ page: String(p) })}
        noun="stores"
      />
      <StoreForm
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        editing={editing ?? null}
      />
    </>
  );
}

export function StoresBoard() {
  return (
    <QueryBoundary>
      <StoresContent />
    </QueryBoundary>
  );
}
