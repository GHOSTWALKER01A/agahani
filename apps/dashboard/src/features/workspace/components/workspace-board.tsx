'use client';

import { useState } from 'react';
import { Download, ExternalLink, HardDriveDownload, LoaderCircle } from 'lucide-react';
import { formatInr, formatNumber } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { SpreadsheetConnector } from '@/features/leads/components/spreadsheet-connector';
import { Button } from '@/shared/components/ui/button';
import { EmptyState, StatBand } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { WorkspaceCharts } from './workspace-charts';
import { WorkbookPreview } from './workbook-preview';
import { dashboardQueries } from '@/features/overview/api/dashboard.queries';
import { useQuery } from '@tanstack/react-query';

/** Unified telemetry workspace across customer leads, procurement, farmers, broadcasts and live workbooks. */
export function WorkspaceBoard() {
  const { data: user } = useSession();
  const writer = canWrite(user);
  const admin = isAdmin(user);

  const { data, isLoading, error } = useQuery(dashboardQueries.workspace());
  const [snapshotNote, setSnapshotNote] = useState<string | null>(null);

  const saveSnapshot = useApiMutation(
    () =>
      api.post<{ path: string; bytes: number; sheetCount: number; generatedAt: string }>(
        '/dashboard/workspace/snapshot',
        {},
      ),
    {
      onSuccess: (res) => {
        setSnapshotNote(
          `Saved ${res.sheetCount}-sheet workbook to ${res.path} (${Math.round(res.bytes / 1024)} KB)`,
        );
      },
    },
  );

  const downloadMasterXlsx = useApiMutation(
    () => api.download('/dashboard/workspace.xlsx', 'agahani-master-workspace.xlsx'),
    { success: 'Downloaded 9-sheet Master Workspace .xlsx' },
  );

  if (isLoading) {
    return (
      <div className="flex h-72 items-center justify-center">
        <LoaderCircle
          className="size-7 animate-spin text-neel-700"
          aria-label="Loading workspace"
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <>
        <PageHeader
          title="Agahani Master Workspace"
          description="Unified live tracker across leads, farmers, procurement, Excel exports & operations graphs."
        />
        <EmptyState
          title="Could not load workspace telemetry"
          body={error?.message ?? 'Check API connectivity and try again.'}
        />
      </>
    );
  }

  const { overview, leads, procurement, assistance, ai } = data;
  const repaymentRate =
    assistance.disbursedInr > 0
      ? Math.round((assistance.repaidInr / assistance.disbursedInr) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agahani Idea & Operations Workspace"
        description="Unified telemetry connecting agahani.in customer popups, live Excel/Google Sheets, harvest procurement, farmers, broadcasts, and financial health."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {leads.sheetStatus.sheetWebUrl && (
              <a
                href={leads.sheetStatus.sheetWebUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-dhaan-700 px-3.5 text-sm font-medium text-white hover:bg-dhaan-800"
              >
                <ExternalLink className="size-4" aria-hidden />
                Open Live Sheet
              </a>
            )}
            <Button
              size="sm"
              loading={downloadMasterXlsx.isPending}
              onClick={() => downloadMasterXlsx.mutate(undefined)}
            >
              <Download className="size-4" aria-hidden />
              Download Master Excel (9 sheets)
            </Button>
            {writer && (
              <Button
                variant="secondary"
                size="sm"
                loading={saveSnapshot.isPending}
                onClick={() => saveSnapshot.mutate(undefined)}
              >
                <HardDriveDownload className="size-4" aria-hidden />
                Save Server .xlsx Snapshot
              </Button>
            )}
          </div>
        }
      />

      {snapshotNote && (
        <div className="flex items-center justify-between rounded-lg border border-dhaan-200 bg-dhaan-50 px-4 py-2.5 text-sm text-dhaan-900">
          <span>{snapshotNote}</span>
          <button
            type="button"
            onClick={() => downloadMasterXlsx.mutate(undefined)}
            className="font-medium underline hover:text-dhaan-950"
          >
            Download copy
          </button>
        </div>
      )}

      <StatBand
        className="xl:grid-cols-4"
        items={[
          {
            label: 'Landing Page Leads',
            value: formatNumber(leads.analytics.summary.total),
            sub: `${leads.analytics.summary.serviceablePct}% in ${leads.zones.live} live pincodes`,
          },
          {
            label: 'Registered Farmers & FPOs',
            value: `${formatNumber(overview.kpis.farmers.total)} · ${formatNumber(overview.kpis.fpos.partners)} FPOs`,
            sub: `${formatNumber(overview.kpis.farmers.women)} women · ${formatNumber(overview.kpis.fpos.members)} FPO members`,
          },
          {
            label: 'Harvest Procured',
            value: `${formatNumber(procurement.totalWeightQtl)} qtl`,
            sub: `${formatInr(procurement.totalGrossInr)} gross · ${procurement.paidLots}/${procurement.totalLots} lots paid`,
          },
          {
            label: 'Assistance & AI Ops',
            value: formatInr(assistance.disbursedInr),
            sub: `${repaymentRate}% repaid · ${formatInr(ai.spendInr30d)} AI (30d)`,
          },
        ]}
      />

      <SpreadsheetConnector writer={writer} admin={admin} showMasterDownload />

      <WorkspaceCharts data={data} />

      <WorkbookPreview
        data={data}
        downloading={downloadMasterXlsx.isPending}
        onDownload={() => downloadMasterXlsx.mutate(undefined)}
      />
    </div>
  );
}
