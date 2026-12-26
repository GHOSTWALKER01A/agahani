'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Download, Send, Upload } from 'lucide-react';
import {
  LOYALTY_SEGMENTS,
  STATE_NAME,
  formatNumber,
  fullName,
  humanize,
  type FarmerListItem,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { Badge, StatusBadge } from '@/shared/components/ui/badge';
import { Select } from '@/shared/components/ui/input';
import { EmptyState, SearchInput } from '@/shared/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { CsvImportSheet } from '@/features/import/components/csv-import-sheet';
import { ContactButtons } from '@/features/contact/components/contact-buttons';
import { PriceBroadcastSheet } from '@/features/broadcasts/components/price-broadcast-sheet';
import { canWrite, useSession } from '@/core/api/queries';
import { formatDate } from '@/core/utils/format';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { asSortOrder, useSortToggle, useUrlFilters } from '@/core/router/url-state';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

const DEFAULTS = {
  search: '',
  stateCode: '',
  district: '',
  fpoId: '',
  status: '',
  loyaltySegment: '',
  gender: '',
  landholdingClass: '',
  giAuthorisedUser: '',
  page: '1',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

export function FarmersBoard() {
  return (
    <QueryBoundary>
      <FarmersBoardContent />
    </QueryBoundary>
  );
}

function FarmersBoardContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const { data: user } = useSession();
  const [importOpen, setImportOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(sp.get('broadcast') === '1');
  // Controls follow `f`; the list follows `applied`, so a filter change keeps the current rows
  // (dimmed) until the new page has loaded.
  const [f, set, { applied, isPending }] = useUrlFilters(DEFAULTS);
  const onSort = useSortToggle(f, set);
  const { data, isFetching } = useSuspenseQuery(farmerQueries.list({ ...applied, pageSize: 25 }));
  const filtered = Object.entries(applied).some(
    ([k, v]) => !['page', 'sortBy', 'sortOrder'].includes(k) && v,
  );

  const columns: Column<FarmerListItem>[] = [
    {
      key: 'name',
      header: 'Farmer',
      sortKey: 'firstName',
      cell: (r) => (
        <div>
          <Link
            href={`/farmers/${r.id}`}
            className="font-medium text-ink-900 hover:text-neel-700"
            onClick={(e) => e.stopPropagation()}
          >
            {fullName(r)}
          </Link>
          <p className="text-[13px] text-ink-500">
            {r.code}, {r.phone}
          </p>
        </div>
      ),
    },
    ...(canWrite(user)
      ? [
          {
            key: 'contact',
            header: 'Contact',
            cell: (r: FarmerListItem) => (
              <ContactButtons target={{ party: 'FARMER', id: r.id, name: fullName(r) }} />
            ),
          },
        ]
      : []),
    {
      key: 'village',
      header: 'Village and block',
      cell: (r) => (
        <span>
          {r.village}
          <span className="block text-[13px] text-ink-500">{r.block}</span>
        </span>
      ),
    },
    {
      key: 'district',
      header: 'District',
      sortKey: 'district',
      cell: (r) => (
        <span>
          {r.district}
          <span className="block text-[13px] text-ink-500">{STATE_NAME[r.stateCode]}</span>
        </span>
      ),
    },
    {
      key: 'land',
      header: 'Land',
      sortKey: 'totalLandAcres',
      align: 'right',
      cell: (r) => (
        <span>
          {formatNumber(r.totalLandAcres)} ac
          <span className="block text-[13px] text-ink-500">{humanize(r.landholdingClass)}</span>
        </span>
      ),
    },
    {
      key: 'fpo',
      header: 'FPO',
      cell: (r) =>
        r.fpo ? (
          <span className="line-clamp-2 max-w-48">{r.fpo.name}</span>
        ) : (
          <span className="text-ink-400">None</span>
        ),
    },
    {
      key: 'segment',
      header: 'Loyalty',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-1">
          {r.loyaltySegment ? (
            <Badge
              tone={
                r.loyaltySegment === 'CHAMPION'
                  ? 'success'
                  : r.loyaltySegment === 'AT_RISK'
                    ? 'danger'
                    : 'accent'
              }
            >
              {humanize(r.loyaltySegment)}
              {r.loyaltyScore != null ? ` · ${r.loyaltyScore}` : ''}
            </Badge>
          ) : (
            <span className="text-ink-400">—</span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <span className="flex flex-wrap gap-1">
          <StatusBadge value={r.status} />
          {r.giAuthorisedUser && (
            <span className="rounded-full bg-haldi-100 px-2 py-0.5 text-[13px] text-neel-900">
              GI
            </span>
          )}
        </span>
      ),
    },
    { key: 'requests', header: 'Requests', align: 'right', cell: (r) => r._count.requests },
    {
      key: 'joined',
      header: 'Added',
      sortKey: 'createdAt',
      cell: (r) => (
        <span className="whitespace-nowrap text-ink-600">{formatDate(r.createdAt)}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Farmers"
        description={`${formatNumber(data.total)} farmer${data.total === 1 ? '' : 's'}${filtered ? ' match these filters' : ' in Agahani’s network'}.`}
        actions={
          canWrite(user) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => setBroadcastOpen(true)}>
                <Send className="size-4" aria-hidden /> Send price update
              </Button>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden /> Import CSV
              </Button>
              <ButtonLink href="/farmers/new">Add farmer</ButtonLink>
            </div>
          )
        }
      />
      <CsvImportSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="farmers"
        title="Bulk import farmers (CSV)"
      />
      <PriceBroadcastSheet
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        initialDistrict={sp.get('district') ?? undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput
          label="Search farmers"
          value={f.search}
          onChange={(search) => set({ search })}
          placeholder="Name, code, phone, village or district"
        />
        <div className="w-40">
          <Select
            aria-label="State"
            options={STATE_OPTIONS}
            placeholder="All states"
            value={f.stateCode}
            onChange={(e) => set({ stateCode: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="Segment"
            options={LOYALTY_SEGMENTS.map((s) => ({ value: s, label: humanize(s) }))}
            placeholder="All segments"
            value={f.loyaltySegment}
            onChange={(e) => set({ loyaltySegment: e.target.value })}
          />
        </div>
        <div className="w-36">
          <Select
            aria-label="Status"
            options={OPT.farmerStatus}
            placeholder="Any status"
            value={f.status}
            onChange={(e) => set({ status: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="Landholding"
            options={OPT.landholding}
            placeholder="Any landholding"
            value={f.landholdingClass}
            onChange={(e) => set({ landholdingClass: e.target.value })}
          />
        </div>
        <div className="w-36">
          <Select
            aria-label="Gender"
            options={OPT.gender}
            placeholder="Any gender"
            value={f.gender}
            onChange={(e) => set({ gender: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="GI status"
            options={[{ value: 'true', label: 'GI authorised users' }]}
            placeholder="GI: any"
            value={f.giAuthorisedUser}
            onChange={(e) => set({ giAuthorisedUser: e.target.value })}
          />
        </div>
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              set({
                search: '',
                stateCode: '',
                district: '',
                fpoId: '',
                status: '',
                loyaltySegment: '',
                gender: '',
                landholdingClass: '',
                giAuthorisedUser: '',
              })
            }
          >
            Clear filters
          </Button>
        )}
      </div>
      {(f.district || f.fpoId) && (
        <p className="mb-3 text-xs text-ink-600">
          Filtered by {f.district ? `district: ${f.district}` : ''}
          {f.district && f.fpoId ? ' · ' : ''}
          {f.fpoId ? `FPO: ${f.fpoId}` : ''}.
        </p>
      )}

      <DataTable
        caption="Farmers"
        columns={columns}
        rows={data.items}
        rowKey={(r) => r.id}
        loading={isPending || isFetching}
        onRowClick={(r) => router.push(`/farmers/${r.id}`)}
        sort={{ sortBy: f.sortBy, sortOrder: asSortOrder(f.sortOrder) }}
        onSort={onSort}
        empty={
          filtered ? (
            <EmptyState
              title="No farmers match these filters"
              body="Try a different spelling, or clear the filters."
            />
          ) : (
            <EmptyState
              title="No farmers yet"
              body="Add the first farmer from a field visit or an FPO meeting."
              action={canWrite(user) && <ButtonLink href="/farmers/new">Add farmer</ButtonLink>}
            />
          )
        }
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        onPage={(p) => set({ page: String(p) })}
        noun="farmers"
      />
      <p className="mt-6 flex items-center gap-1.5 text-[13px] text-ink-500">
        <Download className="size-3.5" aria-hidden /> Tip: filters stay in the address bar, so you
        can bookmark or share a filtered list.
      </p>
    </>
  );
}
