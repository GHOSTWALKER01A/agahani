'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  PUBLIC_PRODUCT_SLUGS,
  formatInr,
  formatNumber,
  humanize,
  sanitizeCsvCell,
  type Paginated,
  type PublicFarmerStory,
  type PublicLabReport,
  type PublicReview,
  type PublicReviewSummary,
} from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { SpreadsheetConnector } from '@/components/leads/spreadsheet-connector';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState, Panel } from '@/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/components/ui/table';
import { api, qs } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { canWrite, isAdmin, useApi, useApiMutation, useSession } from '@/lib/queries';
import { useUrlFilters } from '@/lib/url-state';

const DEFAULTS = { tab: 'leads', status: '', source: '', serviceable: '', page: '1' };

interface LeadRow {
  id: string;
  code: string;
  source: string;
  status: string;
  name: string;
  mobile: string;
  email: string | null;
  pincode: string;
  city: string | null;
  locality: string | null;
  serviceable: boolean;
  frequency: string | null;
  note: string | null;
  sheetSyncStatus?: string;
  sheetRowNumber?: number | null;
  sheetSyncError?: string | null;
  createdAt: string;
}

interface LeadAnalytics {
  summary: { total: number; serviceable: number; waitlist: number; serviceablePct: number; converted: number };
  funnel: { stage: string; count: number }[];
  pincodeDemand: { pincode: string; city: string; locality: string; total: number; serviceable: number; waitlist: number }[];
}

interface DeliveryZoneRow {
  id: string;
  pincode: string;
  locality: string;
  city: string;
  state: string;
  status: 'LIVE' | 'COMING_SOON';
  deliveryDays: string[];
  orderCutoff: string | null;
  minimumOrderInr: number | null;
  deliveryFeeInr: number | null;
}

function PublicOpsScreen() {
  const { data: user } = useSession();
  const [f, set] = useUrlFilters(DEFAULTS);
  const writer = canWrite(user);
  const admin = isAdmin(user);

  return (
    <>
      <PageHeader
        title="Leads & Website Ops"
        description="Manage agahani.in household waitlist & order leads, serviceable pincode zones, NABL lab reports, customer reviews, and farmer stories."
      />

      <div className="mb-5">
        <Segmented
          label="Public Ops Tab"
          value={f.tab}
          onChange={(tab) => set({ tab, page: '1' })}
          options={[
            { value: 'leads', label: 'Household leads' },
            { value: 'zones', label: 'Delivery zones' },
            { value: 'labs', label: 'NABL lab reports' },
            { value: 'reviews', label: 'Reviews & stories' },
          ]}
        />
      </div>

      {f.tab === 'leads' && <LeadsTab f={f} set={set} writer={writer} admin={admin} />}
      {f.tab === 'zones' && <DeliveryZonesTab writer={writer} />}
      {f.tab === 'labs' && <LabReportsTab writer={writer} />}
      {f.tab === 'reviews' && <ReviewsStoriesTab writer={writer} />}
    </>
  );
}

function LeadsTab({
  f,
  set,
  writer,
  admin,
}: {
  f: typeof DEFAULTS;
  set: (p: Partial<typeof DEFAULTS>) => void;
  writer: boolean;
  admin: boolean;
}) {
  const { data, isFetching, error } = useApi<Paginated<LeadRow>>(
    ['leads', f],
    `/leads${qs({ status: f.status, source: f.source, serviceable: f.serviceable, page: f.page, pageSize: 25 })}`,
    { placeholderData: (p) => p },
  );
  const { data: analytics } = useApi<LeadAnalytics>(['lead-analytics'], '/leads/analytics');

  const updateStatus = useApiMutation(
    ({ id, status }: { id: string; status: string }) => api.patch(`/leads/${id}`, { status }),
    { invalidate: [['leads'], ['lead-analytics'], ['lead-sync-status']], success: 'Lead updated' },
  );
  const eraseLead = useApiMutation(
    (id: string) => api.delete(`/leads/${id}`),
    { invalidate: [['leads'], ['lead-analytics'], ['lead-sync-status']], success: 'Lead erased (DPDP logged)' },
  );
  const exportXlsx = useApiMutation(
    () => api.download('/leads/export.xlsx', 'agahani-leads.xlsx'),
    { success: 'Downloaded agahani-leads.xlsx' },
  );

  function exportSafeCsv() {
    if (!data?.items?.length) return;
    const headers = ['Code', 'Created', 'Name', 'Mobile', 'Pincode', 'Locality', 'Serviceable', 'Source', 'Frequency', 'Status', 'Note'];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...data.items.map((r) =>
        [
          r.code,
          r.createdAt.slice(0, 10),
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
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agahani-leads-page-${data.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const columns: Column<LeadRow>[] = [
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
    {
      key: 'where',
      header: 'Pincode & locality',
      cell: (r) => (
        <div>
          <p className="tabular-nums font-medium">{r.pincode}</p>
          <p className="text-[13px] text-ink-500">{r.locality ?? r.city ?? 'Outside delivery area'}</p>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Zone',
      cell: (r) => <Badge tone={r.serviceable ? 'success' : 'warning'}>{r.serviceable ? 'LIVE' : 'WAITLIST'}</Badge>,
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
          <span className="block whitespace-nowrap text-xs text-ink-500">{formatDate(r.createdAt)}</span>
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
            onClick={() => window.confirm(`Erase lead ${r.code} (${r.name}) under DPDP request?`) && eraseLead.mutate(r.id)}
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

      {analytics && analytics.summary.total > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            title={
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="size-4 text-neel-700" aria-hidden />
                Landing Popup Funnel ({analytics.summary.total} captured · {analytics.summary.serviceablePct}% live)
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
                <BarChart data={analytics.funnel} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 16 }}>
                  <CartesianGrid horizontal={false} stroke="#EFEDE9" />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <YAxis type="category" dataKey="stage" width={115} tickLine={false} axisLine={false} tick={{ fill: '#3A3530', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
                  <Bar dataKey="count" fill="#1F2E5A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Demand by Pincode (Serviceable vs Waitlist)">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.pincodeDemand.slice(0, 7)} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis dataKey="pincode" tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A716A', fontSize: 12 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }} />
                  <Bar dataKey="serviceable" stackId="a" name="Serviceable" fill="#2E6F40" />
                  <Bar dataKey="waitlist" stackId="a" name="Waitlist" fill="#E0A21B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      )}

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
          <Button size="sm" loading={exportXlsx.isPending} onClick={() => exportXlsx.mutate(undefined)}>
            <FileSpreadsheet className="size-4" aria-hidden /> Export .xlsx
          </Button>
          <Button variant="secondary" size="sm" disabled={!data?.items?.length} onClick={exportSafeCsv}>
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        </div>
      </div>

      <DataTable
        caption="Household leads"
        columns={columns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error?.message}
        empty={<EmptyState title="No leads captured yet" body="Leads submitted from agahani.in popups, waitlist forms, and pincode checks appear here." />}
      />
      {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} noun="leads" />}
    </div>
  );
}

function DeliveryZonesTab({ writer }: { writer: boolean }) {
  const { data, isLoading, error } = useApi<DeliveryZoneRow[]>(['delivery-zones'], '/public/delivery-zones');
  const [open, setOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('Jamshedpur');
  const [state, setState] = useState('Jharkhand');
  const [status, setStatus] = useState<'LIVE' | 'COMING_SOON'>('LIVE');
  const [days, setDays] = useState('Tuesday, Friday');
  const [cutoff, setCutoff] = useState('6 PM the day before');
  const [minOrder, setMinOrder] = useState('500');
  const [fee, setFee] = useState('0');

  const saveZone = useApiMutation(
    () =>
      api.post('/leads/delivery-zones', {
        pincode: pincode.trim(),
        locality: locality.trim(),
        city: city.trim(),
        state: state.trim(),
        status,
        localities: locality
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        deliveryDays: days
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        orderCutoff: cutoff.trim() || undefined,
        minimumOrderInr: Number(minOrder || 0),
        deliveryFeeInr: Number(fee || 0),
        isActive: true,
      }),
    {
      invalidate: [['delivery-zones']],
      success: 'Delivery zone saved',
      onSuccess: () => setOpen(false),
    },
  );

  const columns: Column<DeliveryZoneRow>[] = [
    { key: 'pincode', header: 'Pincode', cell: (r) => <span className="font-medium tabular-nums">{r.pincode}</span> },
    { key: 'locality', header: 'Locality & city', cell: (r) => <span>{r.locality}, {r.city}, {r.state}</span> },
    { key: 'status', header: 'Status', cell: (r) => <Badge tone={r.status === 'LIVE' ? 'success' : 'warning'}>{r.status}</Badge> },
    { key: 'days', header: 'Delivery days', cell: (r) => r.deliveryDays.join(', ') || '—' },
    { key: 'min', header: 'Min order / fee', align: 'right', cell: (r) => `${r.minimumOrderInr ? formatInr(r.minimumOrderInr) : '₹0'} / ${r.deliveryFeeInr ? formatInr(r.deliveryFeeInr) : 'Free'}` },
  ];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">Powers the live pincode checker and Jamshedpur corridor on agahani.in.</p>
        {writer && <Button onClick={() => setOpen(true)}>Add / update pincode zone</Button>}
      </div>
      <DataTable caption="Delivery zones" columns={columns} rows={data} rowKey={(r) => r.id} loading={isLoading} error={error?.message} empty={<EmptyState title="No active delivery zones" />} />

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add or update pincode zone"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={saveZone.isPending} disabled={!/^\d{6}$/.test(pincode.trim()) || !locality.trim()} onClick={() => saveZone.mutate(undefined)}>
              Save zone
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="6-digit Pincode" required><Input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="831005" /></Field>
            <Field label="Status"><Select value={status} onChange={(e) => setStatus(e.target.value as 'LIVE' | 'COMING_SOON')} options={[{ value: 'LIVE', label: 'LIVE' }, { value: 'COMING_SOON', label: 'COMING_SOON' }]} /></Field>
            <Field label="Primary locality" required><Input value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Kadma" /></Field>
            <Field label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
            <Field label="State"><Input value={state} onChange={(e) => setState(e.target.value)} /></Field>
            <Field label="Order cutoff"><Input value={cutoff} onChange={(e) => setCutoff(e.target.value)} /></Field>
            <Field label="Minimum order (₹)"><Input type="number" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} /></Field>
            <Field label="Delivery fee (₹)"><Input type="number" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
          </div>
          <Field label="Delivery days (comma separated)"><Input value={days} onChange={(e) => setDays(e.target.value)} /></Field>
        </div>
      </Sheet>
    </>
  );
}

function LabReportsTab({ writer }: { writer: boolean }) {
  const { data, isLoading, error } = useApi<PublicLabReport[]>(['lab-reports'], '/public/lab-reports');
  const [open, setOpen] = useState(false);
  const [batchCode, setBatchCode] = useState('');
  const [productSlug, setProductSlug] = useState<string>(PUBLIC_PRODUCT_SLUGS[0]);
  const [packSizeLabel, setPackSizeLabel] = useState('5 kg');
  const [millingDate, setMillingDate] = useState('2026-11-10');
  const [sourcingDistrict, setSourcingDistrict] = useState('Rohtas');
  const [labName, setLabName] = useState('SGS India Pvt Ltd, Kolkata');
  const [nablCertNo, setNablCertNo] = useState('TC-7842');
  const [reportNumber, setReportNumber] = useState('');
  const [status, setStatus] = useState<'PUBLISHED' | 'HELD_BACK'>('PUBLISHED');
  const [summaryEn, setSummaryEn] = useState('Passed moisture, pesticide residue, aflatoxin and heavy-metal panels under FSSAI limits.');
  const [heldBackReason, setHeldBackReason] = useState('');

  const saveReport = useApiMutation(
    () =>
      api.post('/leads/lab-reports', {
        batchCode: batchCode.trim(),
        productSlug,
        packSizeLabel,
        millingDate,
        sourcingDistrict,
        labName,
        nablCertNo,
        reportNumber: reportNumber.trim() || `RPT-${Date.now()}`,
        sampleDrawnOn: millingDate,
        reportIssuedOn: millingDate,
        status,
        summaryEn,
        summaryHi: summaryEn,
        ...(status === 'HELD_BACK' && heldBackReason.trim() && { heldBackReason: heldBackReason.trim() }),
        results: [{ parameter: 'Moisture', method: 'AOAC 925.10', result: '11.4%', fssaiLimit: '<= 14.0%', passed: true }],
      }),
    {
      invalidate: [['lab-reports']],
      success: 'Lab report saved',
      onSuccess: () => setOpen(false),
    },
  );

  const columns: Column<PublicLabReport>[] = [
    { key: 'batch', header: 'Batch code', cell: (r) => <span className="font-medium">{r.batchCode}</span> },
    { key: 'prod', header: 'Product & pack', cell: (r) => `${r.productName} (${r.packSizeLabel})` },
    { key: 'lab', header: 'NABL lab & cert', cell: (r) => <span>{r.labName}<span className="block text-xs text-ink-500">{r.nablCertNo} · {r.reportNumber}</span></span> },
    { key: 'status', header: 'Visibility', cell: (r) => <Badge tone={r.status === 'PUBLISHED' ? 'success' : 'danger'}>{r.status}</Badge> },
    { key: 'date', header: 'Milled', cell: (r) => formatDate(r.millingDate) },
  ];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">Published batch NABL results appear on agahani.in/tests/[batch]; held-back batches display the reason honestly.</p>
        {writer && <Button onClick={() => setOpen(true)}>Publish / hold back lab report</Button>}
      </div>
      <DataTable caption="Lab reports" columns={columns} rows={data} rowKey={(r) => r.id} loading={isLoading} error={error?.message} empty={<EmptyState title="No lab reports yet" />} />

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        wide
        title="Publish or hold back batch lab report"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={saveReport.isPending} disabled={!batchCode.trim()} onClick={() => saveReport.mutate(undefined)}>
              Save report
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Batch code" required><Input value={batchCode} onChange={(e) => setBatchCode(e.target.value)} placeholder="AGH-2026-11-SER-04" /></Field>
            <Field label="Product" required>
              <Select
                value={productSlug}
                onChange={(e) => setProductSlug(e.target.value)}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({ value: s, label: humanize(s.replace(/-/g, '_')) }))}
              />
            </Field>
            <Field label="Pack size"><Input value={packSizeLabel} onChange={(e) => setPackSizeLabel(e.target.value)} /></Field>
            <Field label="Milling date"><Input type="date" value={millingDate} onChange={(e) => setMillingDate(e.target.value)} /></Field>
            <Field label="Sourcing district"><Input value={sourcingDistrict} onChange={(e) => setSourcingDistrict(e.target.value)} /></Field>
            <Field label="Status"><Select value={status} onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'HELD_BACK')} options={[{ value: 'PUBLISHED', label: 'PUBLISHED' }, { value: 'HELD_BACK', label: 'HELD_BACK' }]} /></Field>
            <Field label="Lab name"><Input value={labName} onChange={(e) => setLabName(e.target.value)} /></Field>
            <Field label="NABL cert no."><Input value={nablCertNo} onChange={(e) => setNablCertNo(e.target.value)} /></Field>
            <Field label="Report number"><Input value={reportNumber} onChange={(e) => setReportNumber(e.target.value)} /></Field>
          </div>
          <Field label="Summary (English)"><Textarea rows={2} value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} /></Field>
          {status === 'HELD_BACK' && (
            <Field label="Held-back reason"><Textarea rows={2} value={heldBackReason} onChange={(e) => setHeldBackReason(e.target.value)} /></Field>
          )}
        </div>
      </Sheet>
    </>
  );
}

function ReviewsStoriesTab({ writer }: { writer: boolean }) {
  const { data: reviewData } = useApi<{ summary: PublicReviewSummary; items: PublicReview[] }>(['public-reviews'], '/public/reviews');
  const { data: stories } = useApi<PublicFarmerStory[]>(['public-farmer-stories'], '/public/farmers');
  const [openReview, setOpenReview] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [locality, setLocality] = useState('Kadma');
  const [productSlug, setProductSlug] = useState<string>('katarni-rice');
  const [rating, setRating] = useState('5');
  const [body, setBody] = useState('');
  const [replyText, setReplyText] = useState('');

  const addReview = useApiMutation(
    () =>
      api.post('/leads/reviews', {
        customerName: customerName.trim(),
        locality: locality.trim(),
        productSlug,
        rating: Number(rating),
        body: body.trim(),
        ...(replyText.trim() && { replyText: replyText.trim(), replyBy: 'Ananya, Kadma Hub' }),
        verifiedOrder: true,
        source: 'WHATSAPP_ORDER',
        status: 'APPROVED',
      }),
    {
      invalidate: [['public-reviews']],
      success: 'Review published',
      onSuccess: () => {
        setCustomerName('');
        setBody('');
        setReplyText('');
        setOpenReview(false);
      },
    },
  );

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-xl text-neel-900">
            Household reviews ({formatNumber(reviewData?.summary.totalCount ?? 0)})
          </h3>
          {writer && <Button size="sm" onClick={() => setOpenReview(true)}>Add verified review</Button>}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {(reviewData?.items ?? []).map((r) => (
            <div key={r.id} className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink-900">{r.customerName} · {r.locality}</span>
                <Badge tone="accent">{r.rating} ★ · {r.productName}</Badge>
              </div>
              <p className="mt-2 text-ink-700">{r.body}</p>
              {r.replyText && <p className="mt-2 border-l-2 border-neel-400 pl-3 text-xs text-ink-600">Reply ({r.replyBy}): {r.replyText}</p>}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-display text-xl text-neel-900">Consent-signed farmer stories ({stories?.length ?? 0})</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {(stories ?? []).map((s) => (
            <div key={s.id} className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
              <p className="font-medium text-ink-900">{s.farmerName} — {s.district}, {s.stateCode}</p>
              <p className="text-xs text-ink-500">{s.cropLabel} · {s.fpoName}</p>
              <p className="mt-2 text-ink-700">“{s.quoteEn}”</p>
            </div>
          ))}
        </div>
      </div>

      <Sheet
        open={openReview}
        onClose={() => setOpenReview(false)}
        title="Add verified household review"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenReview(false)}>Cancel</Button>
            <Button loading={addReview.isPending} disabled={!customerName.trim() || !body.trim()} onClick={() => addReview.mutate(undefined)}>
              Publish review
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Customer name" required><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Locality"><Input value={locality} onChange={(e) => setLocality(e.target.value)} /></Field>
            <Field label="Rating (1-5)"><Input type="number" min="1" max="5" value={rating} onChange={(e) => setRating(e.target.value)} /></Field>
          </div>
          <Field label="Product" required>
            <Select
              value={productSlug}
              onChange={(e) => setProductSlug(e.target.value)}
              options={PUBLIC_PRODUCT_SLUGS.map((s) => ({ value: s, label: humanize(s.replace(/-/g, '_')) }))}
            />
          </Field>
          <Field label="Review quote" required><Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Field label="Hub team reply (optional)"><Textarea rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} /></Field>
        </div>
      </Sheet>
    </div>
  );
}

export default function LeadsPage() {
  return (
    <Suspense>
      <PublicOpsScreen />
    </Suspense>
  );
}
