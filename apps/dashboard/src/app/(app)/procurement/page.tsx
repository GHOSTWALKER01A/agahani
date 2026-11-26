'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  calculateProcurementSettlement,
  formatInr,
  formatNumber,
  formatQty,
  fullName,
  type FarmerListItem,
  type FpoListItem,
  type Paginated,
  type ProcurementLotItem,
} from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState, StatBand } from '@/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/components/ui/table';
import { api, qs } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { canWrite, isAdmin, useApi, useApiMutation, useResourceTypes, useSession, useStoresLookup } from '@/lib/queries';
import { useUrlFilters } from '@/lib/url-state';

const DEFAULTS = { storeId: '', page: '1' };

const PAYOUT_TONE: Record<ProcurementLotItem['payoutStatus'], 'warning' | 'accent' | 'success'> = {
  PENDING: 'warning',
  APPROVED: 'accent',
  PAID: 'success',
};

function ProcurementScreen() {
  const { data: user } = useSession();
  const [f, set] = useUrlFilters(DEFAULTS);
  const [openCreate, setOpenCreate] = useState(false);

  const { data, isFetching, error } = useApi<Paginated<ProcurementLotItem>>(
    ['procurement-lots', f],
    `/procurement/lots${qs({ storeId: f.storeId, page: f.page, pageSize: 25 })}`,
    { placeholderData: (p) => p },
  );
  const { data: stores } = useStoresLookup();
  const { data: types } = useResourceTypes();
  const { data: farmers } = useApi<Paginated<FarmerListItem>>(['farmers', 'lookup-brief'], `/farmers${qs({ pageSize: 100, sortBy: 'firstName', sortOrder: 'asc' })}`);
  const { data: fpos } = useApi<Paginated<FpoListItem>>(['fpos', 'lookup-brief'], `/fpos${qs({ pageSize: 100, sortBy: 'name', sortOrder: 'asc' })}`);

  const updatePayout = useApiMutation(
    ({ id, payoutStatus }: { id: string; payoutStatus: 'APPROVED' | 'PAID' }) =>
      api.patch(`/procurement/lots/${id}/payout`, { payoutStatus }),
    {
      invalidate: [['procurement-lots'], ['activity']],
      success: (_, ) => 'Payout status updated',
    },
  );

  const writer = canWrite(user);
  const admin = isAdmin(user);

  const totals = useMemo(() => {
    const items = data?.items ?? [];
    return items.reduce(
      (acc, r) => {
        acc.netKg += r.netWeightKg;
        acc.payableInr += r.netPayableInr;
        if (r.payoutStatus === 'PENDING') acc.pendingInr += r.netPayableInr;
        acc.premiumInr += (r.netWeightKg / 100) * r.agahaniPremiumPerQtl;
        return acc;
      },
      { netKg: 0, payableInr: 0, pendingInr: 0, premiumInr: 0 },
    );
  }, [data?.items]);

  const columns: Column<ProcurementLotItem>[] = [
    {
      key: 'code',
      header: 'Lot & batch',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.code}</p>
          {r.batchCode ? (
            <Link href={`/resources?tab=batches&batch=${encodeURIComponent(r.batchCode)}`} className="text-xs text-neel-700 hover:underline">
              {r.batchCode}
            </Link>
          ) : (
            <span className="text-xs text-ink-400">No batch</span>
          )}
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Farmer / FPO',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">
            {r.farmer ? (
              <Link href={`/farmers/${r.farmer.id}`} className="hover:text-neel-700">
                {fullName(r.farmer)}
              </Link>
            ) : (
              r.fpo?.name ?? 'Direct'
            )}
          </p>
          <p className="text-[13px] text-ink-500">{r.fpo && r.farmer ? r.fpo.name : r.store.name}</p>
        </div>
      ),
    },
    {
      key: 'resource',
      header: 'Commodity',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.resourceType.name}</span>
          <span className="block text-[13px] text-ink-500">{r.store.name}</span>
        </span>
      ),
    },
    {
      key: 'weight',
      header: 'Net weight',
      align: 'right',
      cell: (r) => (
        <span>
          <span className="font-medium tabular-nums">{formatQty(r.netWeightKg, 'KG')}</span>
          <span className="block text-[12px] text-ink-500 tabular-nums">
            Gross {formatNumber(r.grossWeightKg)} kg · {r.moisturePct}% M · {r.foreignMatterPct}% FM
          </span>
        </span>
      ),
    },
    {
      key: 'rate',
      header: 'Mandi + premium',
      align: 'right',
      cell: (r) => (
        <span>
          <span className="tabular-nums">{formatInr(r.mandiModalPerQtl)}/qtl</span>
          <span className="block text-[12px] font-medium text-dhaan-700 tabular-nums">
            +{formatInr(r.agahaniPremiumPerQtl)} Agahani
          </span>
        </span>
      ),
    },
    {
      key: 'payable',
      header: 'Net payable',
      align: 'right',
      cell: (r) => (
        <span>
          <span className="font-medium tabular-nums">{formatInr(r.netPayableInr)}</span>
          {r.creditDeductedInr > 0 && (
            <span className="block text-[12px] text-ink-500 tabular-nums">−{formatInr(r.creditDeductedInr)} credit</span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Payout',
      cell: (r) => (
        <div className="flex flex-col items-start gap-1.5">
          <Badge tone={PAYOUT_TONE[r.payoutStatus]}>{r.payoutStatus}</Badge>
          {admin && r.payoutStatus === 'PENDING' && (
            <button
              type="button"
              onClick={() => updatePayout.mutate({ id: r.id, payoutStatus: 'APPROVED' })}
              className="text-xs font-medium text-neel-700 hover:underline"
            >
              Approve payout
            </button>
          )}
          {admin && r.payoutStatus === 'APPROVED' && (
            <button
              type="button"
              onClick={() => updatePayout.mutate({ id: r.id, payoutStatus: 'PAID' })}
              className="text-xs font-medium text-dhaan-700 hover:underline"
            >
              Mark paid
            </button>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Intake',
      cell: (r) => <span className="whitespace-nowrap text-ink-600">{formatDate(r.createdAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Procurement intake"
        description="Weighbridge grain & makhana intake, moisture/FM deductions, RAW_LOT traceability, and farmer premium payouts."
        actions={writer && <Button onClick={() => setOpenCreate(true)}>Record procurement lot</Button>}
      />

      <StatBand
        className="mb-6 xl:grid-cols-4"
        items={[
          { label: 'Lots shown', value: data ? formatNumber(data.total) : '…', sub: 'Filtered intake entries' },
          { label: 'Net weight (page)', value: `${formatNumber(totals.netKg)} kg`, sub: 'After moisture & FM deductions' },
          { label: 'Pending payouts (page)', value: formatInr(totals.pendingInr), tone: totals.pendingInr > 0 ? 'warning' : 'default' },
          { label: 'Farmer premium (page)', value: formatInr(totals.premiumInr), tone: 'default', sub: 'Logged as PRICE_PREMIUM aid' },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-60">
          <Select
            aria-label="Filter by collection store"
            placeholder="All stores / collection points"
            options={(stores?.items ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
            value={f.storeId}
            onChange={(e) => set({ storeId: e.target.value })}
          />
        </div>
        {f.storeId && (
          <Button variant="ghost" size="sm" onClick={() => set({ storeId: '' })}>
            Clear store filter
          </Button>
        )}
      </div>

      <DataTable
        caption="Procurement lots"
        columns={columns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error?.message}
        empty={
          <EmptyState
            title="No procurement lots yet"
            body="Record weighbridge harvest intake from a farmer or FPO to generate RAW_LOT batch codes and farmer price premiums automatically."
            action={writer && <Button onClick={() => setOpenCreate(true)}>Record first lot</Button>}
          />
        }
      />
      {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} noun="lots" />}

      <CreateLotSheet
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        stores={stores?.items ?? []}
        resourceTypes={types?.items ?? []}
        farmers={farmers?.items ?? []}
        fpos={fpos?.items ?? []}
      />
    </>
  );
}

function CreateLotSheet({
  open,
  onClose,
  stores,
  resourceTypes,
  farmers,
  fpos,
}: {
  open: boolean;
  onClose: () => void;
  stores: { id: string; name: string; city: string }[];
  resourceTypes: { id: string; code: string; name: string; unit: string }[];
  farmers: FarmerListItem[];
  fpos: FpoListItem[];
}) {
  const [farmerId, setFarmerId] = useState('');
  const [fpoId, setFpoId] = useState('');
  const [resourceTypeId, setResourceTypeId] = useState('');
  const [storeId, setStoreId] = useState('');
  const [grossWeightKg, setGrossWeightKg] = useState('500');
  const [moisturePct, setMoisturePct] = useState('12');
  const [foreignMatterPct, setForeignMatterPct] = useState('1');
  const [brokenGrainsPct, setBrokenGrainsPct] = useState('2');
  const [mandiModalPerQtl, setMandiModalPerQtl] = useState('4200');
  const [agahaniPremiumPerQtl, setAgahaniPremiumPerQtl] = useState('350');
  const [creditDeductedInr, setCreditDeductedInr] = useState('0');
  const [overrideReason, setOverrideReason] = useState('');
  const [notes, setNotes] = useState('');

  const selectedFarmer = farmers.find((fr) => fr.id === farmerId);
  const effectiveFpoId = fpoId || selectedFarmer?.fpo?.id || '';
  const selectedFpo = fpos.find((fp) => fp.id === effectiveFpoId);
  const isRedBandFpo = selectedFpo?.qualityBand === 'HIGH_RISK';

  const preview = calculateProcurementSettlement({
    grossWeightKg: Number(grossWeightKg),
    moisturePct: Number(moisturePct),
    foreignMatterPct: Number(foreignMatterPct),
    mandiModalPerQtl: Number(mandiModalPerQtl),
    agahaniPremiumPerQtl: Number(agahaniPremiumPerQtl),
    deductCreditInr: Number(creditDeductedInr),
  });

  const create = useApiMutation(
    () =>
      api.post<ProcurementLotItem>('/procurement/lots', {
        ...(farmerId && { farmerId }),
        ...(fpoId && { fpoId }),
        resourceTypeId,
        storeId,
        grossWeightKg: Number(grossWeightKg),
        moisturePct: Number(moisturePct),
        foreignMatterPct: Number(foreignMatterPct),
        brokenGrainsPct: Number(brokenGrainsPct),
        mandiModalPerQtl: Number(mandiModalPerQtl),
        agahaniPremiumPerQtl: Number(agahaniPremiumPerQtl),
        deductCreditInr: Number(creditDeductedInr || 0),
        ...(isRedBandFpo && overrideReason.trim() && { overrideReason: overrideReason.trim() }),
        ...(notes.trim() && { notes: notes.trim() }),
      }),
    {
      invalidate: [['procurement-lots'], ['resource-types'], ['stock-balances'], ['assistance'], ['activity']],
      success: (res) => `Lot ${res.code} recorded (Batch ${res.batchCode ?? 'assigned'})`,
      onSuccess: () => {
        setNotes('');
        onClose();
      },
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title="Record procurement lot"
      description="Auto-generates a traceable RAW_LOT batch, credits store stock balance, and logs a PRICE_PREMIUM assistance entry when premium > ₹0."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={create.isPending}
            disabled={!resourceTypeId || !storeId || (!farmerId && !fpoId) || Number(grossWeightKg) <= 0 || (isRedBandFpo && overrideReason.trim().length < 3)}
            onClick={() => create.mutate(undefined)}
          >
            Save procurement lot
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Farmer (optional if FPO selected)">
            <Select
              placeholder="Select farmer"
              options={farmers.map((fr) => ({ value: fr.id, label: `${fr.code} — ${fullName(fr)} (${fr.district})` }))}
              value={farmerId}
              onChange={(e) => setFarmerId(e.target.value)}
            />
          </Field>
          <Field label="FPO (optional if Farmer selected)">
            <Select
              placeholder="Select FPO"
              options={fpos.map((fp) => ({ value: fp.id, label: `${fp.code} — ${fp.name}` }))}
              value={fpoId}
              onChange={(e) => setFpoId(e.target.value)}
            />
          </Field>
          <Field label="Resource type" required>
            <Select
              placeholder="Select grain / stock type"
              options={resourceTypes.map((rt) => ({ value: rt.id, label: `${rt.code}: ${rt.name}` }))}
              value={resourceTypeId}
              onChange={(e) => setResourceTypeId(e.target.value)}
            />
          </Field>
          <Field label="Receiving store" required>
            <Select
              placeholder="Select receiving store"
              options={stores.map((st) => ({ value: st.id, label: `${st.name} (${st.city})` }))}
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Gross weight (kg)" required>
            <Input type="number" step="0.1" min="0" value={grossWeightKg} onChange={(e) => setGrossWeightKg(e.target.value)} />
          </Field>
          <Field label="Moisture (%)">
            <Input type="number" step="0.1" min="0" max="40" value={moisturePct} onChange={(e) => setMoisturePct(e.target.value)} />
          </Field>
          <Field label="Foreign matter (%)">
            <Input type="number" step="0.1" min="0" max="20" value={foreignMatterPct} onChange={(e) => setForeignMatterPct(e.target.value)} />
          </Field>
          <Field label="Broken grains (%)">
            <Input type="number" step="0.1" min="0" max="100" value={brokenGrainsPct} onChange={(e) => setBrokenGrainsPct(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mandi modal (₹/qtl)" required>
            <Input type="number" step="10" min="0" value={mandiModalPerQtl} onChange={(e) => setMandiModalPerQtl(e.target.value)} />
          </Field>
          <Field label="Agahani premium (₹/qtl)">
            <Input type="number" step="10" min="0" value={agahaniPremiumPerQtl} onChange={(e) => setAgahaniPremiumPerQtl(e.target.value)} />
          </Field>
          <Field label="Credit recovery deduction (₹)">
            <Input type="number" step="10" min="0" value={creditDeductedInr} onChange={(e) => setCreditDeductedInr(e.target.value)} />
          </Field>
        </div>

        <div className="rounded-lg border border-haldi-300 bg-haldi-50/70 p-4 text-sm">
          <p className="font-medium text-neel-900">Transparent weighbridge settlement preview</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-4 tabular-nums">
            <div>
              <span className="block text-xs text-ink-500">Net weight</span>
              <span className="font-semibold text-ink-900">{formatNumber(preview.netWeightKg)} kg</span>
            </div>
            <div>
              <span className="block text-xs text-ink-500">Quality deduction</span>
              <span className="font-semibold text-sindoor-700">{formatInr(preview.qualityDeductionInr)}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-500">Farmer premium</span>
              <span className="font-semibold text-dhaan-700">+{formatInr(preview.farmerBenefitInr)}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-500">Net payable</span>
              <span className="font-semibold text-neel-900">{formatInr(preview.netPayableInr)}</span>
            </div>
          </div>
        </div>

        <Field label="Weighbridge / inspection notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Lot condition, sack count, moisture meter reading..." />
        </Field>
        {isRedBandFpo && (
          <div className="space-y-2 rounded-lg border border-sindoor-300 bg-sindoor-50 p-3 text-xs text-sindoor-900">
            <p className="font-semibold">
              Blocked by quality evidence: {selectedFpo?.name} is currently in High risk (Red) quality band.
            </p>
            <Field label="Admin written override reason (required to proceed)" required>
              <Input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Second-lab retest sample passed; awaiting PDF upload..."
              />
            </Field>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default function ProcurementPage() {
  return (
    <Suspense>
      <ProcurementScreen />
    </Suspense>
  );
}
