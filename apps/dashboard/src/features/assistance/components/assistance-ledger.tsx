'use client';

import { Suspense } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatInr,
  formatInrCompact,
  formatNumber,
  formatQty,
  fullName,
  humanize,
  type AssistanceListItem,
  type AssistanceSummary,
  type Paginated,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Input, Select } from '@/shared/components/ui/input';
import { Segmented } from '@/shared/components/ui/segmented';
import { EmptyState, Panel, SearchInput, StatBand } from '@/shared/components/ui/misc';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { canWrite, useApi, useApiMutation, useSession } from '@/core/api/queries';
import { api, describeError, qs } from '@/core/api/client';
import { formatDate, monthLabel } from '@/core/utils/format';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { asSortOrder, useSortToggle, useUrlFilters } from '@/core/router/url-state';
import { AssistanceForm } from './assistance-form';
import { AssistanceDetailSheet } from './assistance-detail';

const DEFAULTS = {
  nature: '',
  search: '',
  type: '',
  status: '',
  repaymentStatus: '',
  stateCode: '',
  from: '',
  to: '',
  farmerId: '',
  fpoId: '',
  requestId: '',
  page: '1',
  sortBy: 'deliveredOn',
  sortOrder: 'desc',
  new: '',
  // Prefill for a new record, kept apart from the farmerId/fpoId/requestId list filters.
  forFarmer: '',
  forFpo: '',
  forRequest: '',
  open: '',
};

function AssistanceContent() {
  const { data: user } = useSession();
  const [f, set] = useUrlFilters(DEFAULTS);
  const onSort = useSortToggle(f, set);
  const filters = {
    ...f,
    new: undefined,
    forFarmer: undefined,
    forFpo: undefined,
    forRequest: undefined,
    open: undefined,
    page: undefined,
    sortBy: undefined,
    sortOrder: undefined,
  };
  const listParams = {
    ...f,
    new: undefined,
    forFarmer: undefined,
    forFpo: undefined,
    forRequest: undefined,
    open: undefined,
    pageSize: 25,
  };
  const { data, isFetching, error } = useApi<Paginated<AssistanceListItem>>(
    ['assistance', listParams],
    `/assistance${qs(listParams)}`,
    { placeholderData: (p) => p },
  );
  const { data: summary, error: summaryError } = useApi<AssistanceSummary>(
    ['assistance-summary', filters],
    `/assistance/summary${qs(filters)}`,
  );
  const exportCsv = useApiMutation(
    () => api.download(`/assistance/export.csv${qs(filters)}`, 'agahani-assistance-audit.csv'),
    { success: 'Downloaded assistance CSV audit' },
  );

  const t = summary?.totals;
  const filtered = [
    'search',
    'type',
    'status',
    'repaymentStatus',
    'stateCode',
    'from',
    'to',
    'farmerId',
    'fpoId',
    'requestId',
  ].some((k) => f[k as keyof typeof f]);
  const repaymentRate =
    t && t.repayableInr > 0 ? Math.round((t.repaidInr / t.repayableInr) * 100) : null;

  const columns: Column<AssistanceListItem>[] = [
    {
      key: 'code',
      header: 'Record',
      sortKey: 'deliveredOn',
      cell: (r) => (
        <div className="max-w-64">
          <p className="font-medium text-ink-900">{r.title}</p>
          <p className="text-[13px] text-ink-500">
            {r.code}, {formatDate(r.deliveredOn ?? r.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'to',
      header: 'Received by',
      cell: (r) =>
        r.farmer ? (
          <span>
            {fullName(r.farmer)}
            <span className="block text-[13px] text-ink-500">{r.farmer.village}</span>
          </span>
        ) : (
          <span>
            {r.fpo?.name}
            <span className="block text-[13px] text-ink-500">FPO</span>
          </span>
        ),
    },
    {
      key: 'type',
      header: 'Help',
      cell: (r) => (
        <span className="flex flex-col items-start gap-1">
          <span>{humanize(r.type)}</span>
          <StatusBadge value={r.nature} />
        </span>
      ),
    },
    {
      key: 'qty',
      header: 'Quantity',
      align: 'right',
      cell: (r) =>
        r.quantity != null ? (
          formatQty(r.quantity, r.unit)
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'value',
      header: 'Value',
      sortKey: 'amountInr',
      align: 'right',
      cell: (r) =>
        r.amountInr != null ? (
          <span>
            {formatInr(r.amountInr)}
            {r.farmerBenefitInr ? (
              <span className="block text-[13px] text-dhaan-700">
                {formatInr(r.farmerBenefitInr)} benefit
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'repay',
      header: 'Repayment',
      cell: (r) =>
        r.isRepayable ? (
          <span className="flex flex-col items-start gap-1">
            <StatusBadge value={r.repaymentStatus} />
            <span className="text-[13px] text-ink-500">
              {formatInr(r.amountRepaidInr)} of {formatInr(r.amountInr)}
            </span>
          </span>
        ) : (
          <span className="text-ink-400">Not repayable</span>
        ),
    },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="Assistance audit"
        description="Everything Agahani has delivered to farmers and FPOs: material, money and services, with repayments and verification."
        actions={
          <>
            <Button
              variant="secondary"
              loading={exportCsv.isPending}
              onClick={() => exportCsv.mutate(undefined)}
            >
              <Download className="size-4" aria-hidden /> Export CSV
            </Button>
            {canWrite(user) && (
              <Button
                onClick={() =>
                  set({
                    new: '1',
                    forFarmer: f.farmerId,
                    forFpo: f.fpoId,
                    forRequest: f.requestId,
                  })
                }
              >
                Record assistance
              </Button>
            )}
          </>
        }
      />

      {summaryError && !summary && (
        <p role="alert" className="mb-3 text-sm text-sindoor-700">
          Totals could not be loaded. {describeError(summaryError)}
        </p>
      )}
      <StatBand
        className="mb-6"
        items={[
          {
            label: 'Economic support',
            value: t ? formatInrCompact(t.economicInr) : '…',
            sub: 'Credit, advances, premiums, purchases',
          },
          {
            label: 'In-kind value',
            value: t ? formatInrCompact(t.inKindValueInr) : '…',
            sub: 'Seed, fertiliser, equipment',
          },
          {
            label: 'Services',
            value: t ? formatNumber(t.serviceCount) : '…',
            sub: 'Training, testing, facilitation',
          },
          {
            label: 'Farmers helped',
            value: t ? formatNumber(t.farmersHelped) : '…',
            sub: t && `${t.fposHelped} FPOs too`,
          },
          {
            label: 'Estimated farmer benefit',
            value: t ? formatInrCompact(t.farmerBenefitInr) : '…',
          },
          {
            label: 'Outstanding to recover',
            value: t ? formatInrCompact(t.outstandingInr) : '…',
            sub:
              t &&
              `${formatInrCompact(t.overdueInr)} overdue${repaymentRate !== null ? `, ${repaymentRate}% repaid so far` : ''}`,
            tone: t && t.overdueInr > 0 ? 'danger' : 'default',
          },
        ]}
      />

      <div className="mb-6 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Value delivered each month">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(summary?.byMonth ?? []).map((m) => ({ ...m, label: monthLabel(m.month) }))}
                margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
              >
                <CartesianGrid vertical={false} stroke="#EFEDE9" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7A716A', fontSize: 13 }}
                />
                <YAxis
                  tickFormatter={(v: number) => formatInrCompact(v)}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7A716A', fontSize: 12 }}
                  width={64}
                />
                <Tooltip
                  formatter={(v) => formatInr(Number(v))}
                  cursor={{ fill: '#FDF7E7' }}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 14 }}
                />
                <Legend iconType="square" wrapperStyle={{ fontSize: 13 }} />
                <Bar
                  dataKey="ECONOMIC"
                  name="Economic"
                  stackId="a"
                  fill="#2F6B3A"
                  maxBarSize={30}
                />
                <Bar dataKey="IN_KIND" name="In-kind" stackId="a" fill="#E0A21B" maxBarSize={30} />
                <Bar
                  dataKey="SERVICE"
                  name="Services"
                  stackId="a"
                  fill="#4A5E96"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={30}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="By type of help">
          {summary?.byType.length ? (
            <ul className="divide-y divide-ink-100">
              {summary.byType.slice(0, 8).map((b) => (
                <li key={b.type} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    {humanize(b.type)}
                    <span className="block text-[13px] text-ink-500">
                      {b.count} record{b.count === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="tabular-nums">
                    {b.amountInr ? formatInrCompact(b.amountInr) : '—'}
                  </span>
                </li>
              ))}
            </ul>
          ) : summaryError && !summary ? (
            <p className="text-sm text-ink-500">Breakdown unavailable.</p>
          ) : !summary ? (
            <p className="text-sm text-ink-500">Loading…</p>
          ) : (
            <p className="text-sm text-ink-500">No assistance recorded for these filters.</p>
          )}
        </Panel>
      </div>

      <div className="mb-4 flex flex-col gap-3">
        <Segmented
          label="Nature of help"
          value={f.nature}
          onChange={(nature) => set({ nature })}
          options={[{ value: '', label: 'All' }, ...OPT.assistanceNature]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            label="Search assistance"
            value={f.search}
            onChange={(search) => set({ search })}
            placeholder="Code, title, farmer or FPO"
          />
          <div className="w-48">
            <Select
              aria-label="Type"
              options={OPT.assistanceType}
              placeholder="Any type"
              value={f.type}
              onChange={(e) => set({ type: e.target.value })}
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Status"
              options={OPT.assistanceStatus}
              placeholder="Any status"
              value={f.status}
              onChange={(e) => set({ status: e.target.value })}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Repayment"
              options={OPT.repayment}
              placeholder="Any repayment"
              value={f.repaymentStatus}
              onChange={(e) => set({ repaymentStatus: e.target.value })}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="State"
              options={STATE_OPTIONS}
              placeholder="All states"
              value={f.stateCode}
              onChange={(e) => set({ stateCode: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-1.5 text-sm text-ink-600">
            From{' '}
            <Input
              type="date"
              className="w-40"
              value={f.from}
              onChange={(e) => set({ from: e.target.value })}
            />
          </label>
          <label className="flex items-center gap-1.5 text-sm text-ink-600">
            to{' '}
            <Input
              type="date"
              className="w-40"
              value={f.to}
              onChange={(e) => set({ to: e.target.value })}
            />
          </label>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                set({
                  search: '',
                  type: '',
                  status: '',
                  repaymentStatus: '',
                  stateCode: '',
                  from: '',
                  to: '',
                  farmerId: '',
                  fpoId: '',
                  requestId: '',
                })
              }
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <DataTable
        caption="Assistance records"
        columns={columns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error?.message}
        onRowClick={(r) => set({ open: r.id, page: f.page })}
        sort={{ sortBy: f.sortBy, sortOrder: asSortOrder(f.sortOrder) }}
        onSort={onSort}
        empty={
          <EmptyState
            title={filtered ? 'No records match these filters' : 'No assistance recorded yet'}
            body={
              filtered
                ? undefined
                : 'Record each delivery of seed, credit, training or a price premium so the audit stays complete.'
            }
          />
        }
      />
      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPage={(p) => set({ page: String(p) })}
          noun="records"
        />
      )}

      <AssistanceForm
        key={`${f.forFarmer}:${f.forFpo}:${f.forRequest}`}
        open={f.new === '1'}
        onClose={() => set({ new: '', forFarmer: '', forFpo: '', forRequest: '', page: f.page })}
        prefill={{
          farmerId: f.forFarmer || undefined,
          fpoId: f.forFpo || undefined,
          requestId: f.forRequest || undefined,
        }}
        onCreated={(a) => set({ open: a.id, new: '', forFarmer: '', forFpo: '', forRequest: '' })}
      />
      {/* Keyed per record so the repayment draft never carries over to another entry. */}
      <AssistanceDetailSheet
        key={f.open || 'closed'}
        id={f.open || null}
        onClose={() => set({ open: '', page: f.page })}
      />
    </>
  );
}

export function AssistanceLedger() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AssistanceContent />
    </Suspense>
  );
}
