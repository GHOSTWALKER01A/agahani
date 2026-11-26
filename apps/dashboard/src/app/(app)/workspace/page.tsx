'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  HardDriveDownload,
  LoaderCircle,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInr, formatNumber, humanize, type DashboardOverview } from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { SpreadsheetConnector, type LeadSyncStatusPayload } from '@/components/leads/spreadsheet-connector';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Panel, StatBand } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { canWrite, isAdmin, useApi, useApiMutation, useSession } from '@/lib/queries';

interface WorkspaceData {
  generatedAt: string;
  overview: DashboardOverview;
  leads: {
    analytics: {
      summary: { total: number; serviceable: number; waitlist: number; serviceablePct: number; converted: number };
      funnel: { stage: string; count: number }[];
      dailyTrend: { day: string; serviceable: number; waitlist: number; total: number }[];
      pincodeDemand: { pincode: string; city: string; locality: string; total: number; serviceable: number; waitlist: number }[];
      productDemand: { slug: string; households: number; totalQty: number }[];
      bySource: { name: string; value: number }[];
      byStatus: { name: string; value: number }[];
      byFrequency: { name: string; value: number }[];
      byUtm: { name: string; value: number }[];
    };
    sheetStatus: LeadSyncStatusPayload;
    zones: { total: number; live: number; waitlistZones: number };
    labReportsCount: number;
  };
  farmers: {
    loyaltySegments: { segment: string; count: number }[];
    supportBreakdown: { level: string; count: number }[];
  };
  procurement: {
    totalLots: number;
    paidLots: number;
    totalWeightQtl: number;
    totalGrossInr: number;
    monthlyTrend: { month: string; weightQtl: number; grossInr: number; netPayableInr: number; lots: number }[];
    byCommodity: { commodity: string; weightQtl: number; grossInr: number; lots: number }[];
  };
  broadcasts: {
    totalCampaigns: number;
    delivered: number;
    read: number;
    replies: number;
    campaigns: {
      code: string;
      title: string;
      channel: string;
      status: string;
      recipients: number;
      delivered: number;
      read: number;
      replies: number;
      failed: number;
      costInr: number;
      createdAt: string;
    }[];
  };
  assistance: {
    totalRecords: number;
    disbursedInr: number;
    repaidInr: number;
    farmerBenefitInr: number;
  };
  ai: {
    calls30d: number;
    spendInr30d: number;
    tokens30d: number;
  };
}

const LOYALTY_COLORS: Record<string, string> = {
  CHAMPION: '#2E6F40',
  LOYAL: '#1F2E5A',
  STEADY: '#E0A21B',
  AT_RISK: '#B43C2D',
  NEW: '#7A716A',
};

export default function WorkspacePage() {
  const { data: user } = useSession();
  const writer = canWrite(user);
  const admin = isAdmin(user);

  const { data, isLoading, error } = useApi<WorkspaceData>(['workspace'], '/dashboard/workspace');
  const [sheetPreview, setSheetPreview] = useState<'pincodes' | 'products' | 'commodities' | 'campaigns'>('pincodes');
  const [snapshotNote, setSnapshotNote] = useState<string | null>(null);

  const saveSnapshot = useApiMutation(
    () => api.post<{ path: string; bytes: number; sheetCount: number; generatedAt: string }>('/dashboard/workspace/snapshot', {}),
    {
      onSuccess: (res) => {
        setSnapshotNote(`Saved ${res.sheetCount}-sheet workbook to ${res.path} (${Math.round(res.bytes / 1024)} KB)`);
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
        <LoaderCircle className="size-7 animate-spin text-neel-700" aria-label="Loading workspace" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <>
        <PageHeader title="Agahani Master Workspace" description="Unified live tracker across leads, farmers, procurement, Excel exports & operations graphs." />
        <EmptyState title="Could not load workspace telemetry" body={error?.message ?? 'Check API connectivity and try again.'} />
      </>
    );
  }

  const { overview, leads, farmers, procurement, broadcasts, assistance, ai } = data;
  const repaymentRate = assistance.disbursedInr > 0 ? Math.round((assistance.repaidInr / assistance.disbursedInr) * 100) : 0;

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
            <Button size="sm" loading={downloadMasterXlsx.isPending} onClick={() => downloadMasterXlsx.mutate(undefined)}>
              <Download className="size-4" aria-hidden />
              Download Master Excel (9 sheets)
            </Button>
            {writer && (
              <Button variant="secondary" size="sm" loading={saveSnapshot.isPending} onClick={() => saveSnapshot.mutate(undefined)}>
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

      {/* Section 1: Customer Demand (agahani.in Landing Page Graphs) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title={
            <span className="inline-flex items-center gap-2">
              <TrendingUp className="size-4 text-neel-700" aria-hidden />
              Landing Page Daily Leads (Serviceable vs Waitlist)
            </span>
          }
          action={
            <Link href="/leads" className="text-xs font-medium text-neel-700 hover:underline">
              Manage Leads →
            </Link>
          }
        >
          {leads.analytics.dailyTrend.length === 0 ? (
            <EmptyState title="No lead activity yet" body="Leads submitted on agahani.in will plot daily here and push into Excel." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={leads.analytics.dailyTrend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
                  <Area type="monotone" dataKey="serviceable" stackId="1" name="Serviceable" stroke="#2E6F40" fill="#2E6F40" fillOpacity={0.22} />
                  <Area type="monotone" dataKey="waitlist" stackId="1" name="Waitlist" stroke="#E0A21B" fill="#E0A21B" fillOpacity={0.28} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Popup Conversion Funnel & Product Demand">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">Popup Conversion Stages</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leads.analytics.funnel} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 4 }}>
                    <CartesianGrid horizontal={false} stroke="#EFEDE9" />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} />
                    <YAxis type="category" dataKey="stage" width={104} tickLine={false} axisLine={false} tick={{ fill: '#3A3530', fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }} />
                    <Bar dataKey="count" name="Users" fill="#1F2E5A" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">Top Requested Staples</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leads.analytics.productDemand.slice(0, 6)} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 4 }}>
                    <CartesianGrid horizontal={false} stroke="#EFEDE9" />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="slug"
                      width={96}
                      tickFormatter={(s: string) => humanize(s)}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#3A3530', fontSize: 11 }}
                    />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }} />
                    <Bar dataKey="households" name="Households" fill="#D98A1B" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Section 2: Supply Chain & Field Network Graphs */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Harvest Procurement Trend (Quintals & Gross INR)"
          action={
            <Link href="/procurement" className="text-xs font-medium text-neel-700 hover:underline">
              Open Procurement →
            </Link>
          }
        >
          {procurement.monthlyTrend.length === 0 ? (
            <EmptyState title="No procurement lots logged yet" body="Lots recorded from farmers and FPOs will chart here and populate Sheet 7 in Excel." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={procurement.monthlyTrend} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <YAxis yAxisId="left" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
                  <Bar yAxisId="left" dataKey="weightQtl" name="Net Weight (Qtl)" fill="#1F2E5A" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="grossInr" name="Gross Payout (INR)" stroke="#E0A21B" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Farmer Loyalty Segments & Field Requests Trend"
          action={
            <Link href="/farmers" className="text-xs font-medium text-neel-700 hover:underline">
              Explore Farmers →
            </Link>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">Loyalty Distribution</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={farmers.loyaltySegments} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="#EFEDE9" />
                    <XAxis dataKey="segment" tickFormatter={(s: string) => humanize(s)} tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }} />
                    <Bar dataKey="count" name="Farmers" radius={[4, 4, 0, 0]}>
                      {farmers.loyaltySegments.map((entry) => (
                        <Cell key={entry.segment} fill={LOYALTY_COLORS[entry.segment] ?? '#1F2E5A'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">Requests Opened vs Resolved</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.requestTrend} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="#EFEDE9" />
                    <XAxis dataKey="month" tickFormatter={(m: string) => m.slice(5)} tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }} />
                    <Bar dataKey="opened" name="Opened" fill="#E0A21B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#2E6F40" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Section 3: Interactive Excel Sheet Preview Table */}
      <Panel
        title={
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="size-4 text-neel-700" aria-hidden />
            Live Master Workbook Sheet Preview
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Workbook sheet preview"
              value={sheetPreview}
              onChange={(v) => setSheetPreview(v as typeof sheetPreview)}
              options={[
                { value: 'pincodes', label: 'Pincode Demand' },
                { value: 'products', label: 'Product Demand' },
                { value: 'commodities', label: 'Procurement by Grain' },
                { value: 'campaigns', label: 'Broadcasts' },
              ]}
            />
            <Button
              variant="secondary"
              size="sm"
              loading={downloadMasterXlsx.isPending}
              onClick={() => downloadMasterXlsx.mutate(undefined)}
            >
              <Download className="size-3.5" aria-hidden />
              Download .xlsx
            </Button>
          </div>
        }
      >
        {sheetPreview === 'pincodes' && (
          <div className="overflow-x-auto rounded-lg border border-ink-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                  <th className="px-3 py-2.5 font-semibold">Pincode</th>
                  <th className="px-3 py-2.5 font-semibold">City</th>
                  <th className="px-3 py-2.5 font-semibold">Locality</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total Leads</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Serviceable</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Waitlist</th>
                </tr>
              </thead>
              <tbody>
                {leads.analytics.pincodeDemand.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-ink-500">No pincode demand recorded yet.</td>
                  </tr>
                ) : (
                  leads.analytics.pincodeDemand.map((row) => (
                    <tr key={row.pincode} className="border-b border-ink-200">
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 font-medium text-neel-900 tabular-nums">{row.pincode}</td>
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2">{row.city || '—'}</td>
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2">{row.locality}</td>
                      <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 text-right font-semibold tabular-nums">{row.total}</td>
                      <td className="border-r border-ink-200 bg-[#DCF2E2] px-3 py-2 text-right font-semibold tabular-nums text-[#1E5B31]">{row.serviceable}</td>
                      <td className="bg-[#FEF0D5] px-3 py-2 text-right font-semibold tabular-nums text-[#8B5200]">{row.waitlist}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {sheetPreview === 'products' && (
          <div className="overflow-x-auto rounded-lg border border-ink-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                  <th className="px-3 py-2.5 font-semibold">Product</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Households Requesting</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Declared Monthly Units/Kg</th>
                </tr>
              </thead>
              <tbody>
                {leads.analytics.productDemand.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-ink-500">No product preferences captured yet.</td>
                  </tr>
                ) : (
                  leads.analytics.productDemand.map((row) => (
                    <tr key={row.slug} className="border-b border-ink-200">
                      <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 font-medium text-neel-900">{humanize(row.slug)}</td>
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 text-right font-medium tabular-nums">{row.households}</td>
                      <td className="bg-[#FDF8EB] px-3 py-2 text-right font-medium tabular-nums">{formatNumber(row.totalQty)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {sheetPreview === 'commodities' && (
          <div className="overflow-x-auto rounded-lg border border-ink-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                  <th className="px-3 py-2.5 font-semibold">Commodity</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Lots</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Net Weight (Qtl)</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Gross Value</th>
                </tr>
              </thead>
              <tbody>
                {procurement.byCommodity.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-ink-500">No procurement lots logged yet.</td>
                  </tr>
                ) : (
                  procurement.byCommodity.map((row) => (
                    <tr key={row.commodity} className="border-b border-ink-200">
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 font-medium text-neel-900">{row.commodity}</td>
                      <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 text-right tabular-nums">{row.lots}</td>
                      <td className="border-r border-ink-200 bg-[#FDF8EB] px-3 py-2 text-right font-medium tabular-nums">{formatNumber(row.weightQtl)}</td>
                      <td className="bg-[#FDF8EB] px-3 py-2 text-right font-semibold tabular-nums text-ink-900">{formatInr(row.grossInr)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {sheetPreview === 'campaigns' && (
          <div className="overflow-x-auto rounded-lg border border-ink-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                  <th className="px-3 py-2.5 font-semibold">Code</th>
                  <th className="px-3 py-2.5 font-semibold">Title</th>
                  <th className="px-3 py-2.5 font-semibold">Channel &amp; Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Delivered / Read</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Replies</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Date</th>
                </tr>
              </thead>
              <tbody>
                {broadcasts.campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-ink-500">No broadcasts sent yet.</td>
                  </tr>
                ) : (
                  broadcasts.campaigns.map((c) => (
                    <tr key={c.code} className="border-b border-ink-200">
                      <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 font-medium text-neel-900 tabular-nums">{c.code}</td>
                      <td className="border-r border-ink-200 bg-white px-3 py-2">{c.title}</td>
                      <td className="border-r border-ink-200 bg-[#F4F3FA] px-3 py-2">
                        <Badge>{c.channel}</Badge>{' '}
                        <Badge tone={c.status === 'SENT' ? 'success' : 'neutral'}>{c.status}</Badge>
                      </td>
                      <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 text-right tabular-nums">
                        {c.delivered} / {c.read}
                      </td>
                      <td className="border-r border-ink-200 bg-[#FDF8EB] px-3 py-2 text-right tabular-nums">{c.replies}</td>
                      <td className="bg-[#F8F4EE] px-3 py-2 text-right text-ink-600">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
