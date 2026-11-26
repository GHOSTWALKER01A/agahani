'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Palette,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { Panel } from '@/components/ui/misc';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useApi, useApiMutation } from '@/lib/queries';

export type SpreadsheetProvider = 'GOOGLE_SHEETS' | 'MICROSOFT_365' | 'LOCAL_XLSX';

export interface LeadSyncStatusPayload {
  provider: SpreadsheetProvider;
  cloudConfigured: boolean;
  googleReady: boolean;
  ms365Ready: boolean;
  hasGoogleCredentials: boolean;
  serviceAccountEmail: string | null;
  sheetId: string | null;
  sheetTab: string;
  sheetWebUrl: string | null;
  ms365TableName: string;
  autoSnapshotXlsx: boolean;
  localWorkbookExists: boolean;
  localWorkbookPath: string;
  exportDownloadPath: string;
  counts: {
    total: number;
    PENDING: number;
    SYNCED: number;
    RETRYING: number;
    FAILED: number;
    SKIPPED_UNCONFIGURED: number;
  };
  lastSyncedAt: string | null;
  lastSyncedCode: string | null;
  updatedAt: string | null;
}

interface ActionFeedback {
  ok: boolean;
  message: string;
}

export function SpreadsheetConnector({
  writer,
  admin,
  showMasterDownload = false,
}: {
  writer: boolean;
  admin: boolean;
  showMasterDownload?: boolean;
}) {
  const { data: status, isLoading, refetch } = useApi<LeadSyncStatusPayload>(
    ['lead-sync-status'],
    '/leads/sync/status',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const [provider, setProvider] = useState<SpreadsheetProvider>('GOOGLE_SHEETS');
  const [sheetUrl, setSheetUrl] = useState('');
  const [sheetTab, setSheetTab] = useState('Leads');
  const [ms365TableName, setMs365TableName] = useState('AgahaniLeads');

  useEffect(() => {
    if (!status) return;
    setProvider(status.provider);
    setSheetUrl(status.sheetWebUrl ?? status.sheetId ?? '');
    setSheetTab(status.sheetTab || 'Leads');
    setMs365TableName(status.ms365TableName || 'AgahaniLeads');
  }, [status]);

  const saveConfig = useApiMutation(
    () =>
      api.patch<LeadSyncStatusPayload>('/leads/sync/config', {
        provider,
        sheetUrl: sheetUrl.trim(),
        sheetTab: sheetTab.trim() || 'Leads',
        ms365TableName: ms365TableName.trim() || 'AgahaniLeads',
      }),
    {
      invalidate: [['lead-sync-status'], ['workspace']],
      success: 'Spreadsheet settings saved',
      onSuccess: () => setDrawerOpen(false),
    },
  );

  const testConn = useApiMutation(
    () => api.post<{ ok: boolean; message: string }>('/leads/sync/test', {}),
    {
      onSuccess: (res) => {
        setFeedback({ ok: res.ok, message: res.message });
        void refetch();
      },
    },
  );

  const retrySync = useApiMutation(
    () => api.post<{ queued: number; message: string }>('/leads/sync/retry', {}),
    {
      invalidate: [['lead-sync-status'], ['leads'], ['workspace']],
      onSuccess: (res) => setFeedback({ ok: true, message: res.message }),
    },
  );

  const rebuildSheet = useApiMutation(
    () => api.post<{ rebuilt: boolean; message: string }>('/leads/sync/rebuild', {}),
    {
      invalidate: [['lead-sync-status'], ['leads'], ['workspace']],
      onSuccess: (res) => setFeedback({ ok: res.rebuilt, message: res.message }),
    },
  );

  const formatSheet = useApiMutation(
    () => api.post<{ formatted: boolean; message: string }>('/leads/sync/format', {}),
    {
      invalidate: [['lead-sync-status']],
      onSuccess: (res) => setFeedback({ ok: true, message: res.message }),
    },
  );

  const downloadLeadsXlsx = useApiMutation(
    () => api.download('/leads/export.xlsx', 'agahani-leads.xlsx'),
    { success: 'Downloaded agahani-leads.xlsx' },
  );

  const downloadMasterXlsx = useApiMutation(
    () => api.download('/dashboard/workspace.xlsx', 'agahani-master-workspace.xlsx'),
    { success: 'Downloaded agahani-master-workspace.xlsx' },
  );

  const providerLabel =
    status?.provider === 'GOOGLE_SHEETS'
      ? 'Google Sheets'
      : status?.provider === 'MICROSOFT_365'
        ? 'Microsoft 365 Excel'
        : 'Local Excel (.xlsx)';

  return (
    <Panel
      title={
        <span className="inline-flex items-center gap-2">
          <FileSpreadsheet className="size-4 text-neel-700" aria-hidden />
          Landing Page Spreadsheet &amp; Excel Sync
        </span>
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          {status?.sheetWebUrl && (
            <a
              href={status.sheetWebUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-dhaan-700 px-3 text-xs font-medium text-white hover:bg-dhaan-800"
            >
              <ExternalLink className="size-3.5" aria-hidden />
              Open Live Sheet
            </a>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={downloadLeadsXlsx.isPending}
            onClick={() => downloadLeadsXlsx.mutate(undefined)}
          >
            <Download className="size-3.5" aria-hidden />
            Leads .xlsx
          </Button>
          {showMasterDownload && (
            <Button
              size="sm"
              loading={downloadMasterXlsx.isPending}
              onClick={() => downloadMasterXlsx.mutate(undefined)}
            >
              <Sparkles className="size-3.5" aria-hidden />
              Master Workspace .xlsx
            </Button>
          )}
          {admin && (
            <Button variant="secondary" size="sm" onClick={() => setDrawerOpen(true)}>
              <Settings2 className="size-3.5" aria-hidden />
              Configure link
            </Button>
          )}
        </div>
      }
    >
      {isLoading || !status ? (
        <p className="text-sm text-ink-500">Checking spreadsheet connection…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 bg-paper-50 px-4 py-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={status.cloudConfigured ? 'success' : 'warning'}>
                  {status.cloudConfigured ? `LIVE · ${providerLabel}` : `LOCAL .XLSX READY · ${providerLabel} NOT CREDENTIALED`}
                </Badge>
                <span className="text-xs text-ink-600 tabular-nums">
                  {status.counts.total} total leads · {status.counts.SYNCED} synced ·{' '}
                  {status.counts.PENDING + status.counts.RETRYING} queued · {status.counts.FAILED} failed
                </span>
              </div>
              {status.sheetWebUrl ? (
                <p className="text-xs text-ink-700">
                  Connected workbook:{' '}
                  <a
                    href={status.sheetWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-neel-700 underline underline-offset-2 hover:text-neel-900"
                  >
                    {status.sheetWebUrl}
                  </a>
                </p>
              ) : (
                <p className="text-xs text-ink-600">
                  No cloud spreadsheet URL is linked yet. Your leads are safely stored in PostgreSQL and exported as a real multi-sheet{' '}
                  <code className="rounded bg-ink-100 px-1 py-0.5 text-[11px]">{status.localWorkbookPath}</code> workbook — paste your Google Sheet or M365 Excel link under{' '}
                  <strong>Configure link</strong> whenever ready.
                </p>
              )}
              {status.lastSyncedAt && (
                <p className="text-[11px] text-ink-500">
                  Last cloud row synced: {status.lastSyncedCode} at {formatDate(status.lastSyncedAt)}
                </p>
              )}
            </div>

            {writer && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" loading={testConn.isPending} onClick={() => testConn.mutate(undefined)}>
                  Test connection
                </Button>
                <Button variant="secondary" size="sm" loading={retrySync.isPending} onClick={() => retrySync.mutate(undefined)}>
                  <RefreshCw className="size-3.5" aria-hidden />
                  Sync &amp; refresh .xlsx
                </Button>
                <Button variant="secondary" size="sm" loading={formatSheet.isPending} onClick={() => formatSheet.mutate(undefined)}>
                  <Palette className="size-3.5" aria-hidden />
                  Apply sheet colours
                </Button>
                {admin && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={rebuildSheet.isPending}
                    onClick={() =>
                      window.confirm('Rebuild all rows in the configured Google Sheet / local .xlsx from PostgreSQL?') &&
                      rebuildSheet.mutate(undefined)
                    }
                  >
                    Rebuild rows
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-200 bg-white px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-700">
              <Palette className="size-3.5 text-neel-700" aria-hidden />
              Sheet Column Pattern:
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-neel-800 bg-[#18304C] px-2 py-0.5 font-medium text-[#FAF7F2]">
              Header Row (Navy + Gold Rule)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-200 bg-[#F3F6FA] px-2 py-0.5 text-ink-800">
              A–C Identity &amp; Time
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-200 bg-white px-2 py-0.5 text-ink-800">
              D–F Customer Contact
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-200 bg-[#EFF7F1] px-2 py-0.5 text-ink-800">
              G–I Location &amp; Zone
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-200 bg-[#FDF8EB] px-2 py-0.5 text-ink-800">
              J–K Basket &amp; Cadence
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-200 bg-[#F4F3FA] px-2 py-0.5 text-ink-800">
              L–M Consents &amp; UTM
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-dhaan-200 bg-[#DCF2E2] px-2 py-0.5 font-medium text-[#1E5B31]">
              Live / Converted
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-haldi-300 bg-[#FEF0D5] px-2 py-0.5 font-medium text-[#8B5200]">
              Waitlist / Pending
            </span>
          </div>

          {!status.cloudConfigured && (
            <div className="flex items-start gap-2.5 rounded-lg border border-haldi-300 bg-haldi-50/70 px-3.5 py-2.5 text-xs text-ink-800">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-haldi-700" aria-hidden />
              <div>
                <p className="font-medium text-ink-900">
                  Backend cloud sync credentials needed in <code>apps/api/.env</code> for automatic Google Sheets / Excel Online pushes:
                </p>
                {status.provider === 'GOOGLE_SHEETS' ? (
                  <p className="mt-0.5 text-ink-700">
                    {status.hasGoogleCredentials
                      ? `Google service account (${status.serviceAccountEmail}) is loaded — click "Configure link" to paste your Sheet URL and share the sheet with that email as Editor.`
                      : 'Set GOOGLE_SERVICE_ACCOUNT_JSON and LEADS_SHEET_ID in apps/api/.env, share the Google Sheet with the service account email as Editor, then click "Test connection".'}
                  </p>
                ) : status.provider === 'MICROSOFT_365' ? (
                  <p className="mt-0.5 text-ink-700">
                    Set <code>MS365_TENANT_ID</code>, <code>MS365_CLIENT_ID</code>, <code>MS365_CLIENT_SECRET</code>,{' '}
                    <code>MS365_DRIVE_ID</code>, <code>MS365_ITEM_ID</code>, and <code>MS365_WORKBOOK_WEB_URL</code> in <code>apps/api/.env</code>.
                  </p>
                ) : (
                  <p className="mt-0.5 text-ink-700">
                    Running in Local Excel (.xlsx) mode — click <strong>Leads .xlsx</strong> or <strong>Master Workspace .xlsx</strong> anytime to open the live workbook in Microsoft Excel.
                  </p>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
                feedback.ok
                  ? 'border-dhaan-200 bg-dhaan-50 text-dhaan-900'
                  : 'border-sindoor-200 bg-sindoor-50 text-sindoor-800'
              }`}
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              <span>{feedback.message}</span>
            </div>
          )}
        </div>
      )}

      <Sheet
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Configure Live Excel / Google Sheet Link"
        description="Connect your landing page popup (agahani.in) directly to Google Sheets or Microsoft 365 Excel Online while keeping PostgreSQL & .xlsx snapshots synced."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveConfig.mutate(undefined);
          }}
          className="space-y-4"
        >
          <Field label="Spreadsheet provider">
            <Select
              value={provider}
              onChange={(e) => setProvider(e.target.value as SpreadsheetProvider)}
              options={[
                { value: 'GOOGLE_SHEETS', label: 'Google Sheets (Option A — recommended)' },
                { value: 'MICROSOFT_365', label: 'Microsoft 365 Excel Online (Option B — Graph API)' },
                { value: 'LOCAL_XLSX', label: 'Local .xlsx Workbook Only (no cloud API needed)' },
              ]}
            />
          </Field>

          <Field
            label={provider === 'MICROSOFT_365' ? 'OneDrive / SharePoint Workbook URL' : 'Google Sheet URL or Spreadsheet ID'}
            hint={
              provider === 'GOOGLE_SHEETS'
                ? 'Paste the full https://docs.google.com/spreadsheets/d/.../edit URL or bare ID. Share Editor access with your service account email.'
                : 'Paste the Excel Online share URL so "Open Live Sheet" links straight to it.'
            }
          >
            <Input
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              placeholder={
                provider === 'GOOGLE_SHEETS'
                  ? 'https://docs.google.com/spreadsheets/d/1AbC.../edit'
                  : 'https://onedrive.live.com/edit.aspx?...'
              }
            />
          </Field>

          {provider === 'GOOGLE_SHEETS' && (
            <Field label="Worksheet tab name" hint="Tab name inside your Google Sheet (default: Leads)">
              <Input value={sheetTab} onChange={(e) => setSheetTab(e.target.value)} placeholder="Leads" />
            </Field>
          )}

          {provider === 'MICROSOFT_365' && (
            <Field label="Excel Table name" hint="Named table inside your Excel workbook (default: AgahaniLeads)">
              <Input value={ms365TableName} onChange={(e) => setMs365TableName(e.target.value)} placeholder="AgahaniLeads" />
            </Field>
          )}

          {status?.serviceAccountEmail && (
            <div className="rounded-md border border-ink-200 bg-paper-50 p-3 text-xs">
              <p className="font-medium text-ink-800">Service account email (grant Editor access on your Google Sheet):</p>
              <code className="mt-1 block break-all text-neel-800">{status.serviceAccountEmail}</code>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveConfig.isPending}>
              Save spreadsheet connection
            </Button>
          </div>
        </form>
      </Sheet>
    </Panel>
  );
}
