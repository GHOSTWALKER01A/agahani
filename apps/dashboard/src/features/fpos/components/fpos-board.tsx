'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import {
  FPO_QUALITY_BANDS,
  STATE_NAME,
  formatNumber,
  humanize,
  type FpoListItem,
  type Paginated,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Badge, StatusBadge } from '@/shared/components/ui/badge';
import { Select } from '@/shared/components/ui/input';
import { EmptyState, SearchInput } from '@/shared/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { CsvImportSheet } from '@/features/import/components/csv-import-sheet';
import { QualityBandBadge } from './fpo-quality-tab';
import { canWrite, useApi, useSession } from '@/core/api/queries';
import { qs } from '@/core/api/client';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { asSortOrder, useSortToggle, useUrlFilters } from '@/core/router/url-state';

const DEFAULTS = {
  search: '',
  stateCode: '',
  partnershipStatus: '',
  qualityBand: '',
  legalForm: '',
  giAuthorisedUser: '',
  page: '1',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

export function FposBoard() {
  const router = useRouter();
  const { data: user } = useSession();
  const [importOpen, setImportOpen] = useState(false);
  const [f, set] = useUrlFilters(DEFAULTS);
  const onSort = useSortToggle(f, set);
  const { data, isFetching, error } = useApi<Paginated<FpoListItem>>(
    ['fpos', f],
    `/fpos${qs({ ...f, pageSize: 25 })}`,
    { placeholderData: (p) => p },
  );
  const filtered = [
    'search',
    'stateCode',
    'partnershipStatus',
    'qualityBand',
    'legalForm',
    'giAuthorisedUser',
  ].some((k) => f[k as keyof typeof f]);

  const columns: Column<FpoListItem>[] = [
    {
      key: 'name',
      header: 'FPO',
      sortKey: 'name',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.name}</p>
          <p className="text-[13px] text-ink-500">
            {r.code}
            {r.shortName && `, ${r.shortName}`}
          </p>
        </div>
      ),
    },
    {
      key: 'district',
      header: 'District',
      sortKey: 'district',
      cell: (r) => (
        <span>
          {r.district}
          <span className="block text-[13px] text-ink-500">
            {r.block}, {STATE_NAME[r.stateCode]}
          </span>
        </span>
      ),
    },
    {
      key: 'members',
      header: 'Members',
      sortKey: 'totalMembers',
      align: 'right',
      cell: (r) => (
        <span>
          {formatNumber(r.totalMembers)}
          {r.womenMembers != null && r.totalMembers > 0 && (
            <span className="block text-[13px] text-ink-500">
              {Math.round((r.womenMembers / r.totalMembers) * 100)}% women
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'commodities',
      header: 'Commodities',
      cell: (r) => (
        <span className="flex max-w-56 flex-wrap gap-1">
          {r.primaryCommodities.slice(0, 3).map((c) => (
            <Badge key={c}>{c}</Badge>
          ))}
          {r.primaryCommodities.length > 3 && (
            <span className="text-[13px] text-ink-500">+{r.primaryCommodities.length - 3}</span>
          )}
        </span>
      ),
    },
    {
      key: 'quality',
      header: 'Quality trust',
      cell: (r) => <QualityBandBadge band={r.qualityBand} underReview={r.documentUnderReview} />,
    },
    { key: 'linked', header: 'Linked farmers', align: 'right', cell: (r) => r._count.farmers },
    {
      key: 'chair',
      header: 'Chairperson',
      cell: (r) => (
        <span>
          {r.chairpersonName}
          <span className="block text-[13px] text-ink-500">{r.chairpersonPhone}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Partnership',
      cell: (r) => (
        <span className="flex flex-wrap gap-1">
          <StatusBadge value={r.partnershipStatus} />
          {r.giAuthorisedUser && <Badge tone="accent">GI</Badge>}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="FPOs"
        description={
          data
            ? `${formatNumber(data.total)} farmer producer organisation${data.total === 1 ? '' : 's'}${filtered ? ' match these filters' : ''}.`
            : 'Farmer producer organisations Agahani sources from or is talking to.'
        }
        actions={
          canWrite(user) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden /> Import CSV
              </Button>
              <Link href="/fpos/new">
                <Button>Register FPO</Button>
              </Link>
            </div>
          )
        }
      />
      <CsvImportSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="fpos"
        title="Bulk import FPOs (CSV)"
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput
          label="Search FPOs"
          value={f.search}
          onChange={(search) => set({ search })}
          placeholder="Name, code, CIN, district or commodity"
        />
        <div className="w-44">
          <Select
            aria-label="State"
            options={STATE_OPTIONS}
            placeholder="All states"
            value={f.stateCode}
            onChange={(e) => set({ stateCode: e.target.value })}
          />
        </div>
        <div className="w-44">
          <Select
            aria-label="Partnership stage"
            options={OPT.partnership}
            placeholder="Any stage"
            value={f.partnershipStatus}
            onChange={(e) => set({ partnershipStatus: e.target.value })}
          />
        </div>
        <div className="w-44">
          <Select
            aria-label="Quality band"
            options={FPO_QUALITY_BANDS.map((b) => ({ value: b, label: humanize(b) }))}
            placeholder="Any quality band"
            value={f.qualityBand}
            onChange={(e) => set({ qualityBand: e.target.value })}
          />
        </div>
        <div className="w-44">
          <Select
            aria-label="Legal form"
            options={OPT.legalForm}
            placeholder="Any legal form"
            value={f.legalForm}
            onChange={(e) => set({ legalForm: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="GI status"
            options={[{ value: 'true', label: 'GI authorised' }]}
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
                partnershipStatus: '',
                qualityBand: '',
                legalForm: '',
                giAuthorisedUser: '',
              })
            }
          >
            Clear filters
          </Button>
        )}
      </div>
      <DataTable
        caption="FPOs"
        columns={columns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error?.message}
        onRowClick={(r) => router.push(`/fpos/${r.id}`)}
        sort={{ sortBy: f.sortBy, sortOrder: asSortOrder(f.sortOrder) }}
        onSort={onSort}
        empty={
          filtered ? (
            <EmptyState title="No FPOs match these filters" />
          ) : (
            <EmptyState
              title="No FPOs registered yet"
              body="Start with the FPOs you have already met in Garhwa, Daltonganj and Bihar."
              action={
                canWrite(user) && (
                  <Link href="/fpos/new">
                    <Button>Register FPO</Button>
                  </Link>
                )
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
          onPage={(p) => set({ page: String(p) })}
          noun="FPOs"
        />
      )}
    </>
  );
}
