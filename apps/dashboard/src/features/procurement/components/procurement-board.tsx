'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  formatInr,
  formatNumber,
  formatQty,
  fullName,
  type ProcurementLotItem,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Select } from '@/shared/components/ui/input';
import { EmptyState, StatBand } from '@/shared/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { api } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { useResourceTypes } from '@/features/resources/api/resources.queries';
import { useStoresLookup } from '@/features/stores/api/stores.queries';
import { useUrlFilters } from '@/core/router/url-state';
import { CreateLotSheet } from './create-lot-sheet';
import { procurementQueries } from '@/features/procurement/api/procurement.queries';
import { dashboardKeys, procurementKeys } from '@/core/api/query-keys';
import { useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

const DEFAULTS = { storeId: '', page: '1' };

const PAYOUT_TONE: Record<ProcurementLotItem['payoutStatus'], 'warning' | 'accent' | 'success'> = {
  PENDING: 'warning',
  APPROVED: 'accent',
  PAID: 'success',
};

/** Weighbridge grain & makhana intake board with RAW_LOT traceability and payout approval. */
export function ProcurementBoard() {
  return (
    <QueryBoundary>
      <ProcurementBoardContent />
    </QueryBoundary>
  );
}

function ProcurementBoardContent() {
  const { data: user } = useSession();
  // The store picker follows `f`; the lots follow `applied`, so a change keeps the current rows
  // (dimmed) until the new page has loaded.
  const [f, set, { applied, isPending }] = useUrlFilters(DEFAULTS);
  const [openCreate, setOpenCreate] = useState(false);
  const [pendingPayout, setPendingPayout] = useState<{
    lot: ProcurementLotItem;
    nextStatus: 'APPROVED' | 'PAID';
  } | null>(null);

  const { data, isFetching } = useSuspenseQuery(
    procurementQueries.lots({ storeId: applied.storeId, page: applied.page, pageSize: 25 }),
  );
  // Lookups for the store filter and the new-lot sheet: they never hold up the board.
  const { data: stores } = useStoresLookup();
  const { data: types } = useResourceTypes();

  const updatePayout = useApiMutation(
    ({ id, payoutStatus }: { id: string; payoutStatus: 'APPROVED' | 'PAID' }) =>
      api.patch(`/procurement/lots/${id}/payout`, { payoutStatus }),
    {
      invalidate: [procurementKeys.all, dashboardKeys.all],
      success: 'Payout status updated',
      onSuccess: () => setPendingPayout(null),
    },
  );

  const writer = canWrite(user);
  const admin = isAdmin(user);

  const totals = useMemo(
    () =>
      data.items.reduce(
        (acc, r) => {
          acc.netKg += r.netWeightKg;
          acc.payableInr += r.netPayableInr;
          if (r.payoutStatus === 'PENDING') acc.pendingInr += r.netPayableInr;
          acc.premiumInr += (r.netWeightKg / 100) * r.agahaniPremiumPerQtl;
          return acc;
        },
        { netKg: 0, payableInr: 0, pendingInr: 0, premiumInr: 0 },
      ),
    [data.items],
  );

  const columns: Column<ProcurementLotItem>[] = [
    {
      key: 'code',
      header: 'Lot & batch',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.code}</p>
          {r.batchCode ? (
            <Link
              href={`/resources?tab=batches&batch=${encodeURIComponent(r.batchCode)}`}
              className="text-xs text-neel-700 hover:underline"
            >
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
              (r.fpo?.name ?? 'Direct')
            )}
          </p>
          <p className="text-[13px] text-ink-500">
            {r.fpo && r.farmer ? r.fpo.name : r.store.name}
          </p>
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
            <span className="block text-[12px] text-ink-500 tabular-nums">
              −{formatInr(r.creditDeductedInr)} credit
            </span>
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
              onClick={() => setPendingPayout({ lot: r, nextStatus: 'APPROVED' })}
              className="text-xs font-medium text-neel-700 hover:underline"
            >
              Approve payout
            </button>
          )}
          {admin && r.payoutStatus === 'APPROVED' && (
            <button
              type="button"
              onClick={() => setPendingPayout({ lot: r, nextStatus: 'PAID' })}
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
      cell: (r) => (
        <span className="whitespace-nowrap text-ink-600">{formatDate(r.createdAt)}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Procurement intake"
        description="Weighbridge grain & makhana intake, moisture/FM deductions, RAW_LOT traceability, and farmer premium payouts."
        actions={
          writer && <Button onClick={() => setOpenCreate(true)}>Record procurement lot</Button>
        }
      />

      <StatBand
        className="mb-6 xl:grid-cols-4"
        items={[
          {
            label: 'Lots shown',
            value: formatNumber(data.total),
            sub: 'Filtered intake entries',
          },
          {
            label: 'Net weight (page)',
            value: `${formatNumber(totals.netKg)} kg`,
            sub: 'After moisture & FM deductions',
          },
          {
            label: 'Pending payouts (page)',
            value: formatInr(totals.pendingInr),
            tone: totals.pendingInr > 0 ? 'warning' : 'default',
          },
          {
            label: 'Farmer premium (page)',
            value: formatInr(totals.premiumInr),
            tone: 'default',
            sub: 'Logged as PRICE_PREMIUM aid',
          },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-60">
          <Select
            aria-label="Filter by collection store"
            placeholder="All stores / collection points"
            options={(stores?.items ?? []).map((s) => ({
              value: s.id,
              label: `${s.name} (${s.city})`,
            }))}
            value={f.storeId}
            onChange={(e) => set({ storeId: e.target.value, page: '1' })}
          />
        </div>
        {f.storeId && (
          <Button variant="ghost" size="sm" onClick={() => set({ storeId: '', page: '1' })}>
            Clear store filter
          </Button>
        )}
      </div>

      <DataTable
        caption="Procurement lots"
        columns={columns}
        rows={data.items}
        rowKey={(r) => r.id}
        loading={isPending || isFetching}
        empty={
          <EmptyState
            title="No procurement lots yet"
            body="Record weighbridge harvest intake from a farmer or FPO to generate RAW_LOT batch codes and farmer price premiums automatically."
            action={writer && <Button onClick={() => setOpenCreate(true)}>Record first lot</Button>}
          />
        }
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        onPage={(p) => set({ page: String(p) })}
        noun="lots"
      />

      <CreateLotSheet
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        stores={stores?.items ?? []}
        resourceTypes={types?.items ?? []}
      />

      <ConfirmDialog
        open={Boolean(pendingPayout)}
        onClose={() => setPendingPayout(null)}
        title={
          pendingPayout?.nextStatus === 'PAID' ? 'Mark lot payout as Paid' : 'Approve lot payout'
        }
        description={
          pendingPayout
            ? `Transition ${pendingPayout.lot.code} (${formatInr(pendingPayout.lot.netPayableInr)} net payable) to ${pendingPayout.nextStatus}?`
            : ''
        }
        confirmLabel={pendingPayout?.nextStatus === 'PAID' ? 'Mark Paid' : 'Approve payout'}
        tone="primary"
        loading={updatePayout.isPending}
        onConfirm={() => {
          if (pendingPayout) {
            updatePayout.mutate({
              id: pendingPayout.lot.id,
              payoutStatus: pendingPayout.nextStatus,
            });
          }
        }}
      />
    </>
  );
}
