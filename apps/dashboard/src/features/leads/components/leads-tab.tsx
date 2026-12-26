'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  humanize,
  sanitizeCsvCell,
  type LeadItem,
} from '@agahani/shared';
import { SpreadsheetConnector } from './spreadsheet-connector';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Select } from '@/shared/components/ui/input';
import { EmptyState, Panel } from '@/shared/components/ui/misc';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { api, saveBlob } from '@/core/api/client';
import { formatDate, localDateInput } from '@/core/utils/format';
import { useApiMutation } from '@/core/api/queries';
import { ContactButtons } from '@/features/contact/components/contact-buttons';
import { leadQueries } from '@/features/leads/api/leads.queries';
import { writes } from '@/core/api/invalidation';
import { usePrefetchQuery, useSuspenseQuery } from '@tanstack/react-query';

export const LEAD_OPS_DEFAULTS = {
  tab: 'leads',
  status: '',
  source: '',
  serviceable: '',
  page: '1',
};

export type LeadOpsFilters = typeof LEAD_OPS_DEFAULTS;

/**
 * Household leads list. Reads with useSuspenseQuery: render it inside a QueryBoundary.
 * `f` drives the filter controls, `applied` the list (see useUrlFilters).
 */
export function LeadsTab({
  f,
  set,
  applied,
  isPending,
  writer,
  admin,
}: {
  f: LeadOpsFilters;
  set: (p: Partial<LeadOpsFilters>) => void;
  applied: LeadOpsFilters;
  isPending: boolean;
  writer: boolean;
  admin: boolean;
}) {
  const [pendingErase, setPendingErase] = useState<LeadItem | null>(null);

  // The funnel charts render in their own section below; start them now so they load alongside
  // the list instead of after it.
  usePrefetchQuery(leadQueries.analytics());
  const { data, isFetching } = useSuspenseQuery(
    leadQueries.list({
      status: applied.status,
      source: applied.source,
      serviceable: applied.serviceable,
      page: applied.page,
      pageSize: 25,
    }),
  );

  const updateStatus = useApiMutation(
    ({ id, status }: { id: string; status: string }) => api.patch(`/leads/${id}`, { status }),
    { invalidate: writes.lead(), success: 'Lead updated' },
  );
  const eraseLead = useApiMutation((id: string) => api.delete(`/leads/${id}`), {
    invalidate: writes.lead(),
    success: 'Lead erased (DPDP logged)',
    onSuccess: () => setPendingErase(null),
  });
  const exportXlsx = useApiMutation(
    () => api.download('/leads/export.xlsx', 'agahani-leads.xlsx'),
    { success: 'Downloaded agahani-leads.xlsx' },
  );

  function exportSafeCsv() {
    if (!data.items.length) return;
    const headers = [
      'Code',
      'Created',
      'Name',
      'Mobile',
      'Pincode',
      'Locality',
      'Serviceable',
      'Source',
      'Frequency',
      'Status',
      'Note',
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...data.items.map((r) =>
        [
          r.code,
          localDateInput(new Date(r.createdAt)),
          r.name,
          r.mobile,
          r.pincode,
          r.locality ?? r.city ?? '',
          r.serviceable ? 'LIVE' : 'WAITLIST',
          r.source,
          r.frequency ?? '',
          r.status,
          r.note ?? '',
        ]
          .map(sanitizeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    saveBlob(blob, `agahani-leads-page-${data.page}.csv`);
  }

  const columns: Column<LeadItem>[] = [
    {
      key: 'code',
      header: 'Lead',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.name}</p>
          <p className="text-[13px] text-ink-500">
            {r.code} · {r.mobile}
          </p>
        </div>
      ),
    },
    ...(writer
      ? [
          {
            key: 'contact',
            header: 'Contact',
            cell: (r: LeadItem) => (
              <ContactButtons target={{ party: 'CUSTOMER', id: r.id, name: r.name }} />
            ),
          },
        ]
      : []),
    {
      key: 'where',
      header: 'Pincode & locality',
      cell: (r) => (
        <div>
          <p className="tabular-nums font-medium">{r.pincode}</p>
          <p className="text-[13px] text-ink-500">
            {r.locality ?? r.city ?? 'Outside delivery area'}
          </p>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Zone',
      cell: (r) => (
        <Badge tone={r.serviceable ? 'success' : 'warning'}>
          {r.serviceable ? 'LIVE' : 'WAITLIST'}
        </Badge>
      ),
    },
    {
      key: 'source',
      header: 'Source & cadence',
      cell: (r) => (
        <span className="text-[13px]">
          {r.source}
          {r.frequency && <span className="block text-ink-500">{r.frequency}</span>}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) =>
        writer ? (
          <Select
            aria-label={`Status for ${r.code}`}
            className="h-8 w-36 text-xs"
            value={r.status}
            options={LEAD_STATUSES.map((s) => ({ value: s, label: s }))}
            onChange={(e) => updateStatus.mutate({ id: r.id, status: e.target.value })}
          />
        ) : (
          <Badge>{r.status}</Badge>
        ),
    },
    {
      key: 'created',
      header: 'Sheet Sync & Captured',
      cell: (r) => (
        <div className="space-y-0.5">
          <Badge
            tone={
              r.sheetSyncStatus === 'SYNCED'
                ? 'success'
                : r.sheetSyncStatus === 'FAILED'
                  ? 'danger'
                  : 'neutral'
            }
          >
            {r.sheetSyncStatus === 'SYNCED'
              ? `Synced${r.sheetRowNumber ? ` #${r.sheetRowNumber}` : ''}`
              : r.sheetSyncStatus === 'SKIPPED_UNCONFIGURED'
                ? 'Local .xlsx'
                : humanize(r.sheetSyncStatus ?? 'PENDING')}
          </Badge>
          <span className="block whitespace-nowrap text-xs text-ink-500">
            {formatDate(r.createdAt)}
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'DPDP',
      align: 'right',
      cell: (r) =>
        admin ? (
          <button
            type="button"
            onClick={() => setPendingErase(r)}
            className="text-xs font-medium text-sindoor-700 hover:underline"
          >
            Erase
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <SpreadsheetConnector writer={writer} admin={admin} showMasterDownload />

      {/* The charts load on their own, so a failure there never takes the leads list down. */}
      <QueryBoundary variant="panel" fallback={<LeadAnalyticsSkeleton />}>
        <LeadAnalyticsPanels />
      </QueryBoundary>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <Select
              aria-label="Lead status"
              placeholder="All statuses"
              options={LEAD_STATUSES.map((s) => ({ value: s, label: s }))}
              value={f.status}
              onChange={(e) => set({ status: e.target.value, page: '1' })}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Lead source"
              placeholder="All sources"
              options={LEAD_SOURCES.map((s) => ({ value: s, label: s }))}
              value={f.source}
              onChange={(e) => set({ source: e.target.value, page: '1' })}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Serviceable"
              placeholder="Zone: any"
              options={[
                { value: 'true', label: 'Serviceable (LIVE)' },
                { value: 'false', label: 'Waitlist only' },
              ]}
              value={f.serviceable}
              onChange={(e) => set({ serviceable: e.target.value, page: '1' })}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            loading={exportXlsx.isPending}
            onClick={() => exportXlsx.mutate(undefined)}
          >
            <FileSpreadsheet className="size-4" aria-hidden /> Export .xlsx
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!data.items.length}
            onClick={exportSafeCsv}
          >
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        </div>
      </div>

      <DataTable
        caption="Household leads"
        columns={columns}
        rows={data.items}
        rowKey={(r) => r.id}
        loading={isPending || isFetching}
        empty={
          <EmptyState
            title="No leads captured yet"
            body="Leads submitted from agahani.in popups, waitlist forms, and pincode checks appear here."
          />
        }
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        onPage={(p) => set({ page: String(p) })}
        noun="leads"
      />

      <ConfirmDialog
        open={Boolean(pendingErase)}
        onClose={() => setPendingErase(null)}
        title="Erase household lead (DPDP)"
        description={
          pendingErase
            ? `Permanently anonymise mobile, email and personal details for ${pendingErase.code} (${pendingErase.name})?`
            : ''
        }
        confirmLabel="Erase lead PII"
        tone="danger"
        loading={eraseLead.isPending}
        onConfirm={() => {
          if (pendingErase) eraseLead.mutate(pendingErase.id);
        }}
      />
    </div>
  );
}

/** Popup funnel and pincode demand charts; nothing until the first lead is captured. */
function LeadAnalyticsPanels() {
  const { data: analytics } = useSuspenseQuery(leadQueries.analytics());
  if (analytics.summary.total === 0) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title={
          <span className="inline-flex items-center gap-2">
            <BarChart3 className="size-4 text-neel-700" aria-hidden />
            Landing Popup Funnel ({analytics.summary.total} captured ·{' '}
            {analytics.summary.serviceablePct}% live)
          </span>
        }
        action={
          <Link href="/workspace" className="text-xs font-medium text-neel-700 hover:underline">
            Open full Workspace &amp; Graphs →
          </Link>
        }
      >
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.funnel}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 0, left: 16 }}
            >
              <CartesianGrid horizontal={false} stroke="#EFEDE9" />
              <XAxis
                type="number"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#7A716A', fontSize: 12 }}
              />
              <YAxis
                type="category"
                dataKey="stage"
                width={115}
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#3A3530', fontSize: 12 }}
              />
              <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
              <Bar dataKey="count" fill="#1F2E5A" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Demand by Pincode (Serviceable vs Waitlist)">
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.pincodeDemand.slice(0, 7)}
              margin={{ top: 4, right: 8, bottom: 0, left: -12 }}
            >
              <CartesianGrid vertical={false} stroke="#EFEDE9" />
              <XAxis
                dataKey="pincode"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#7A716A', fontSize: 12 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#7A716A', fontSize: 12 }}
                allowDecimals={false}
              />
              <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
              <Bar dataKey="serviceable" stackId="a" name="Serviceable" fill="#2E6F40" />
              <Bar
                dataKey="waitlist"
                stackId="a"
                name="Waitlist"
                fill="#E0A21B"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}

function LeadAnalyticsSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PanelSkeleton lines={5} />
      <PanelSkeleton lines={5} />
    </div>
  );
}
