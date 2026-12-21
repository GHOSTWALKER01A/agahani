'use client';

import { Suspense, useState } from 'react';
import {
  fullName,
  humanize,
  type Paginated,
  type RequestCounts,
  type RequestDetail,
  type RequestListItem,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Select } from '@/shared/components/ui/input';
import { Segmented } from '@/shared/components/ui/segmented';
import { EmptyState, SearchInput } from '@/shared/components/ui/misc';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import {
  AssistanceForm,
  type AssistancePrefill,
} from '@/features/assistance/components/assistance-form';
import { canWrite, useApi, useSession } from '@/core/api/queries';
import { qs } from '@/core/api/client';
import { dueLabel } from '@/core/utils/format';
import { cn } from '@/core/utils/cn';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { asSortOrder, useSortToggle, useUrlFilters } from '@/core/router/url-state';
import { RequestForm } from './request-form';
import { RequestDetailSheet } from './request-detail';

const DEFAULTS = {
  bucket: 'open',
  search: '',
  category: '',
  priority: '',
  kind: '',
  stateCode: '',
  farmerId: '',
  fpoId: '',
  page: '1',
  sortBy: 'slaDueAt',
  sortOrder: 'asc',
  new: '',
  // Who a new request is for. Kept apart from the farmerId/fpoId list filters so opening or
  // closing the form never changes which requests the list shows.
  forFarmer: '',
  forFpo: '',
  open: '',
};

function RequestsContent() {
  const { data: user } = useSession();
  const [f, set] = useUrlFilters(DEFAULTS);
  const onSort = useSortToggle(f, set);
  const [assistFor, setAssistFor] = useState<AssistancePrefill | null>(null);

  const apiParams = {
    ...f,
    new: undefined,
    forFarmer: undefined,
    forFpo: undefined,
    open: undefined,
    bucket: f.bucket === 'overdue' ? 'open' : f.bucket,
    overdue: f.bucket === 'overdue' ? 'true' : undefined,
    pageSize: 25,
  };
  const { data, isFetching, error } = useApi<Paginated<RequestListItem>>(
    ['requests', apiParams],
    `/requests${qs(apiParams)}`,
    { placeholderData: (p) => p },
  );
  const { data: counts } = useApi<RequestCounts>(['request-counts'], '/requests/counts');
  const filtered = [
    'search',
    'category',
    'priority',
    'kind',
    'stateCode',
    'farmerId',
    'fpoId',
  ].some((k) => f[k as keyof typeof f]);

  const columns: Column<RequestListItem>[] = [
    {
      key: 'ticket',
      header: 'Request',
      sortKey: 'createdAt',
      cell: (r) => (
        <div className="max-w-72">
          <p className="font-medium text-ink-900">{r.title}</p>
          <p className="text-[13px] text-ink-500">{r.ticketNo}</p>
        </div>
      ),
    },
    {
      key: 'from',
      header: 'From',
      cell: (r) =>
        r.farmer ? (
          <span>
            {fullName(r.farmer)}
            <span className="block text-[13px] text-ink-500">
              {r.farmer.village}, {r.farmer.district}
            </span>
          </span>
        ) : (
          <span>
            {r.fpo?.name}
            <span className="block text-[13px] text-ink-500">FPO</span>
          </span>
        ),
    },
    {
      key: 'category',
      header: 'Category',
      cell: (r) => (
        <span>
          {humanize(r.category)}
          <span className="block text-[13px] text-ink-500">{humanize(r.kind)}</span>
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      cell: (r) => <StatusBadge value={r.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      cell: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: 'due',
      header: 'Response',
      sortKey: 'slaDueAt',
      cell: (r) => {
        const d = dueLabel(r.slaDueAt, r.status, r.resolvedAt, r.createdAt);
        return (
          <span
            className={cn(
              'whitespace-nowrap',
              d.tone === 'danger' && 'font-medium text-sindoor-700',
              d.tone === 'warning' && 'text-haldi-700',
              d.tone === 'muted' && 'text-ink-500',
            )}
          >
            {d.text}
          </span>
        );
      },
    },
    {
      key: 'assignee',
      header: 'Assigned to',
      cell: (r) => r.assignedTo?.name ?? <span className="text-ink-400">Unassigned</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Requests"
        description="Issues farmers face and things they need: logged in the field, tracked to an outcome."
        actions={
          canWrite(user) && (
            <Button onClick={() => set({ new: '1', forFarmer: f.farmerId, forFpo: f.fpoId })}>
              Log a request
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-3">
        <Segmented
          label="Show"
          value={f.bucket}
          onChange={(bucket) =>
            set({
              bucket,
              sortBy: bucket === 'resolved' || bucket === 'all' ? 'createdAt' : 'slaDueAt',
              sortOrder: bucket === 'resolved' || bucket === 'all' ? 'desc' : 'asc',
            })
          }
          options={[
            { value: 'open', label: 'Open', count: counts?.open },
            { value: 'overdue', label: 'Overdue', count: counts?.overdue },
            { value: 'resolved', label: 'Resolved', count: counts?.resolved },
            { value: 'all', label: 'All', count: counts?.all },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            label="Search requests"
            value={f.search}
            onChange={(search) => set({ search })}
            placeholder="Ticket, title, farmer, village or FPO"
          />
          <div className="w-44">
            <Select
              aria-label="Category"
              options={OPT.requestCategory}
              placeholder="Any category"
              value={f.category}
              onChange={(e) => set({ category: e.target.value })}
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Priority"
              options={OPT.priority}
              placeholder="Any priority"
              value={f.priority}
              onChange={(e) => set({ priority: e.target.value })}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Type"
              options={OPT.requestKind}
              placeholder="Issues and needs"
              value={f.kind}
              onChange={(e) => set({ kind: e.target.value })}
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
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                set({
                  search: '',
                  category: '',
                  priority: '',
                  kind: '',
                  stateCode: '',
                  farmerId: '',
                  fpoId: '',
                })
              }
            >
              Clear filters
            </Button>
          )}
        </div>
        {(f.farmerId || f.fpoId) && (
          <p className="text-sm text-ink-600">
            Showing requests for one {f.farmerId ? 'farmer' : 'FPO'}.
          </p>
        )}
      </div>

      <DataTable
        caption="Requests"
        columns={columns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error?.message}
        onRowClick={(r) => set({ open: r.id, page: f.page })}
        sort={{ sortBy: f.sortBy, sortOrder: asSortOrder(f.sortOrder) }}
        onSort={onSort}
        empty={
          f.bucket === 'overdue' ? (
            <EmptyState
              title="Nothing overdue"
              body="Every open request is within its response time."
            />
          ) : (
            <EmptyState
              title={filtered ? 'No requests match these filters' : 'No requests here'}
              body={
                filtered
                  ? undefined
                  : 'Log requests from field visits, calls and FPO meetings so nothing is forgotten.'
              }
            />
          )
        }
      />
      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPage={(p) => set({ page: String(p), open: f.open })}
          noun="requests"
        />
      )}

      <RequestForm
        key={`${f.forFarmer}:${f.forFpo}`}
        open={f.new === '1'}
        onClose={() => set({ new: '', forFarmer: '', forFpo: '', page: f.page })}
        farmerId={f.forFarmer || undefined}
        fpoId={f.forFpo || undefined}
        onCreated={(r) => set({ open: r.id, new: '', forFarmer: '', forFpo: '' })}
      />
      {/* Keyed per record so a half-typed note or comment never carries over to another ticket. */}
      <RequestDetailSheet
        key={f.open || 'closed'}
        id={f.open || null}
        onClose={() => set({ open: '', page: f.page })}
        onRecordAssistance={(r: RequestDetail) =>
          setAssistFor({
            requestId: r.id,
            requestLabel: r.ticketNo,
            farmerId: r.farmer?.id,
            fpoId: r.farmer ? undefined : r.fpo?.id,
            title: r.title,
            resourceTypeId: r.resourceType?.id,
            quantity: r.quantity,
            unit: r.unit,
          })
        }
      />
      <AssistanceForm
        key={`${assistFor?.requestId ?? ''}:${assistFor?.farmerId ?? ''}:${assistFor?.fpoId ?? ''}`}
        open={!!assistFor}
        onClose={() => setAssistFor(null)}
        prefill={assistFor ?? {}}
      />
    </>
  );
}

export function RequestsBoard() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestsContent />
    </Suspense>
  );
}
