'use client';

import { useState } from 'react';
import { useForm, useFormState, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import {
  CheckCircle2,
  CircleAlert,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Palette,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  UpdateLeadSheetConfigSchema,
  type LeadSyncStatusPayload,
  type SpreadsheetProvider,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Input, Select } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { Panel } from '@/shared/components/ui/misc';
import { api, describeError } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { leadQueries } from '@/features/leads/api/leads.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';
import { dashboardKeys, leadKeys } from '@/core/api/query-keys';

export type { LeadSyncStatusPayload, SpreadsheetProvider };

type SheetConfigValues = z.input<typeof UpdateLeadSheetConfigSchema>;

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
  const {
    data: status,
    isLoading,
    error: statusError,
    refetch,
  } = useQuery(leadQueries.syncStatus());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rebuildConfirmOpen, setRebuildConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const form = useForm<SheetConfigValues>({
    resolver: zodFormResolver(UpdateLeadSheetConfigSchema),
    defaultValues: {
      provider: 'GOOGLE_SHEETS',
      sheetUrl: '',
      sheetTab: 'Leads',
      ms365TableName: 'AgahaniLeads',
    },
  });
  const { errors } = useFormState({ control: form.control });
  const provider =
    useWatch({ control: form.control, name: 'provider' }) ?? status?.provider ?? 'GOOGLE_SHEETS';

  function openConfigDrawer() {
    form.reset({
      provider: status?.provider ?? 'GOOGLE_SHEETS',
      sheetUrl: status?.sheetWebUrl ?? status?.sheetId ?? '',
      sheetTab: status?.sheetTab || 'Leads',
      ms365TableName: status?.ms365TableName || 'AgahaniLeads',
    });
    setDrawerOpen(true);
  }

  const saveConfig = useApiMutation(
    (values: SheetConfigValues) =>
      api.patch<LeadSyncStatusPayload>('/leads/sync/config', {
        provider: values.provider,
        sheetUrl: (values.sheetUrl ?? '').trim(),
        sheetTab: (values.sheetTab ?? '').trim() || 'Leads',
        ms365TableName: (values.ms365TableName ?? '').trim() || 'AgahaniLeads',
      }),
    {
      invalidate: [leadKeys.syncStatus(), dashboardKeys.workspace()],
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
      invalidate: writes.lead(),
      onSuccess: (res) => setFeedback({ ok: true, message: res.message }),
    },
  );

  const rebuildSheet = useApiMutation(
    () => api.post<{ rebuilt: boolean; message: string }>('/leads/sync/rebuild', {}),
    {
      invalidate: writes.lead(),
      onSuccess: (res) => {
        setRebuildConfirmOpen(false);
        setFeedback({ ok: res.rebuilt, message: res.message });
      },
    },
  );

  const formatSheet = useApiMutation(
    () => api.post<{ formatted: boolean; message: string }>('/leads/sync/format', {}),
    {
      invalidate: [leadKeys.syncStatus()],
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
            <Button variant="secondary" size="sm" onClick={openConfigDrawer}>
              <Settings2 className="size-3.5" aria-hidden />
              Configure link
            </Button>
          )}
        </div>
      }
    >
      {statusError && !status ? (
        <p role="alert" className="text-sm text-sindoor-700">
          Could not check the spreadsheet connection. {describeError(statusError)}
        </p>
      ) : isLoading || !status ? (
        <p className="text-sm text-ink-500">Checking spreadsheet connection…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 bg-paper-50 px-4 py-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={status.cloudConfigured ? 'success' : 'warning'}>
                  {status.cloudConfigured
                    ? `LIVE · ${providerLabel}`
                    : `LOCAL .XLSX READY · ${providerLabel} NOT CREDENTIALED`}
                </Badge>
                <span className="text-xs text-ink-600 tabular-nums">
                  {status.counts.total} total leads · {status.counts.SYNCED} synced ·{' '}
                  {status.counts.PENDING + status.counts.RETRYING} queued · {status.counts.FAILED}{' '}
                  failed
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
                  No cloud spreadsheet URL is linked yet. Your leads are safely stored in PostgreSQL
                  and exported as a real multi-sheet{' '}
                  <code className="rounded bg-ink-100 px-1 py-0.5 text-[11px]">
                    {status.localWorkbookPath}
                  </code>{' '}
                  workbook — paste your Google Sheet or M365 Excel link under{' '}
                  <strong>Configure link</strong> whenever ready.
                </p>
              )}
              {status.lastSyncedAt && (
                <p className="text-[11px] text-ink-500">
                  Last cloud row synced: {status.lastSyncedCode} at{' '}
                  {formatDate(status.lastSyncedAt)}
                </p>
              )}
            </div>

            {writer && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={testConn.isPending}
                  onClick={() => testConn.mutate(undefined)}
                >
                  Test connection
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={retrySync.isPending}
                  onClick={() => retrySync.mutate(undefined)}
                >
                  <RefreshCw className="size-3.5" aria-hidden />
                  Sync &amp; refresh .xlsx
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={formatSheet.isPending}
                  onClick={() => formatSheet.mutate(undefined)}
                >
                  <Palette className="size-3.5" aria-hidden />
                  Apply sheet colours
                </Button>
                {admin && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={rebuildSheet.isPending}
                    onClick={() => setRebuildConfirmOpen(true)}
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
                  Backend cloud sync credentials needed in <code>apps/api/.env</code> for automatic
                  Google Sheets / Excel Online pushes:
                </p>
                {status.provider === 'GOOGLE_SHEETS' ? (
                  <p className="mt-0.5 text-ink-700">
                    {status.hasGoogleCredentials
                      ? `Google service account (${status.serviceAccountEmail}) is loaded — click "Configure link" to paste your Sheet URL and share the sheet with that email as Editor.`
                      : 'Set GOOGLE_SERVICE_ACCOUNT_JSON and LEADS_SHEET_ID in apps/api/.env, share the Google Sheet with the service account email as Editor, then click "Test connection".'}
                  </p>
                ) : status.provider === 'MICROSOFT_365' ? (
                  <p className="mt-0.5 text-ink-700">
                    Set <code>MS365_TENANT_ID</code>, <code>MS365_CLIENT_ID</code>,{' '}
                    <code>MS365_CLIENT_SECRET</code>, <code>MS365_DRIVE_ID</code>,{' '}
                    <code>MS365_ITEM_ID</code>, and <code>MS365_WORKBOOK_WEB_URL</code> in{' '}
                    <code>apps/api/.env</code>.
                  </p>
                ) : (
                  <p className="mt-0.5 text-ink-700">
                    Running in Local Excel (.xlsx) mode — click <strong>Leads .xlsx</strong> or{' '}
                    <strong>Master Workspace .xlsx</strong> anytime to open the live workbook in
                    Microsoft Excel.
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
              role={feedback.ok ? 'status' : 'alert'}
            >
              {feedback.ok ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              ) : (
                <CircleAlert className="size-4 shrink-0" aria-hidden />
              )}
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
          onSubmit={form.handleSubmit((values) => saveConfig.mutate(values))}
          className="space-y-4"
        >
          <Field label="Spreadsheet provider" error={errors.provider?.message}>
            <Select
              {...form.register('provider')}
              options={[
                { value: 'GOOGLE_SHEETS', label: 'Google Sheets (Option A — recommended)' },
                {
                  value: 'MICROSOFT_365',
                  label: 'Microsoft 365 Excel Online (Option B — Graph API)',
                },
                { value: 'LOCAL_XLSX', label: 'Local .xlsx Workbook Only (no cloud API needed)' },
              ]}
            />
          </Field>

          <Field
            label={
              provider === 'MICROSOFT_365'
                ? 'OneDrive / SharePoint Workbook URL'
                : 'Google Sheet URL or Spreadsheet ID'
            }
            hint={
              provider === 'GOOGLE_SHEETS'
                ? 'Paste the full https://docs.google.com/spreadsheets/d/.../edit URL or bare ID. Share Editor access with your service account email.'
                : 'Paste the Excel Online share URL so "Open Live Sheet" links straight to it.'
            }
            error={errors.sheetUrl?.message}
          >
            <Input
              {...form.register('sheetUrl')}
              placeholder={
                provider === 'GOOGLE_SHEETS'
                  ? 'https://docs.google.com/spreadsheets/d/1AbC.../edit'
                  : 'https://onedrive.live.com/edit.aspx?...'
              }
            />
          </Field>

          {provider === 'GOOGLE_SHEETS' && (
            <Field
              label="Worksheet tab name"
              hint="Tab name inside your Google Sheet (default: Leads)"
              error={errors.sheetTab?.message}
            >
              <Input {...form.register('sheetTab')} placeholder="Leads" />
            </Field>
          )}

          {provider === 'MICROSOFT_365' && (
            <Field
              label="Excel Table name"
              hint="Named table inside your Excel workbook (default: AgahaniLeads)"
              error={errors.ms365TableName?.message}
            >
              <Input {...form.register('ms365TableName')} placeholder="AgahaniLeads" />
            </Field>
          )}

          {status?.serviceAccountEmail && (
            <div className="rounded-md border border-ink-200 bg-paper-50 p-3 text-xs">
              <p className="font-medium text-ink-800">
                Service account email (grant Editor access on your Google Sheet):
              </p>
              <code className="mt-1 block break-all text-neel-800">
                {status.serviceAccountEmail}
              </code>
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

      <ConfirmDialog
        open={rebuildConfirmOpen}
        onClose={() => setRebuildConfirmOpen(false)}
        title="Rebuild spreadsheet rows"
        description="Rebuild all rows in the configured Google Sheet and local .xlsx snapshot from PostgreSQL?"
        confirmLabel="Rebuild rows"
        tone="primary"
        loading={rebuildSheet.isPending}
        onConfirm={() => rebuildSheet.mutate(undefined)}
      />
    </Panel>
  );
}
