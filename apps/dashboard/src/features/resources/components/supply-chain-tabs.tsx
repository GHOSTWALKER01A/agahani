'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ArrowRightLeft, Search } from 'lucide-react';
import {
  StoreTransferSchema,
  formatNumber,
  formatQty,
  type ResourceTypeItem,
  type StockBalanceItem,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { EmptyState, Panel } from '@/shared/components/ui/misc';
import { DataTable, type Column } from '@/shared/components/ui/table';
import { PanelSkeleton, TableSkeleton } from '@/shared/components/ui/skeletons';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { api } from '@/core/api/client';
import { cn } from '@/core/utils/cn';
import { formatDate } from '@/core/utils/format';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { useStoresLookup } from '@/features/stores/api/stores.queries';
import { resourceQueries } from '@/features/resources/api/resources.queries';
import { writes } from '@/core/api/invalidation';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';

type StoreTransferValues = z.input<typeof StoreTransferSchema>;

export function StoreBalancesTab({
  writer,
  types,
}: {
  writer: boolean;
  types: ResourceTypeItem[];
}) {
  // The select follows `storeId` at once; the table follows `shownStoreId`, set in a transition so
  // the current rows stay (dimmed) while another store's balances load. A controlled select bound
  // to transition state would snap back until the transition commits.
  const [storeId, setStoreId] = useState('');
  const [shownStoreId, setShownStoreId] = useState('');
  const [isPending, startTransition] = useTransition();
  const [transferOpen, setTransferOpen] = useState(false);
  const { data: stores } = useStoresLookup();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="w-64">
          <Select
            aria-label="Filter by store"
            placeholder="All stores"
            options={(stores?.items ?? []).map((s) => ({
              value: s.id,
              label: `${s.name} (${s.city})`,
            }))}
            value={storeId}
            onChange={(e) => {
              const next = e.target.value;
              setStoreId(next);
              startTransition(() => setShownStoreId(next));
            }}
          />
        </div>
        {writer && (
          <Button onClick={() => setTransferOpen(true)}>
            <ArrowRightLeft className="size-4" aria-hidden /> Transfer between stores
          </Button>
        )}
      </div>

      <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
        <StoreBalancesTable storeId={shownStoreId} isPending={isPending} />
      </QueryBoundary>

      <StoreTransferSheet
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        stores={stores?.items ?? []}
        types={types}
      />
    </>
  );
}

function StoreBalancesTable({ storeId, isPending }: { storeId: string; isPending: boolean }) {
  const { data, isFetching } = useSuspenseQuery(resourceQueries.balances(storeId));

  const columns: Column<StockBalanceItem>[] = [
    {
      key: 'store',
      header: 'Store / Warehouse',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.storeName}</span>
          <span className="block text-xs text-ink-500">{r.storeCity}</span>
        </span>
      ),
    },
    {
      key: 'resource',
      header: 'Resource type',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.resourceTypeName}</span>
          <span className="block text-xs text-ink-500">{r.resourceTypeCode}</span>
        </span>
      ),
    },
    {
      key: 'qty',
      header: 'Balance on hand',
      align: 'right',
      cell: (r) => (
        <span className="font-medium tabular-nums">{formatQty(r.quantity, r.unit)}</span>
      ),
    },
    { key: 'updated', header: 'Last moved', cell: (r) => formatDate(r.updatedAt) },
  ];

  return (
    <DataTable
      caption="Per-store stock balances"
      columns={columns}
      rows={data}
      rowKey={(r) => r.id}
      loading={isPending || isFetching}
      empty={
        <EmptyState
          title="No store-level balances yet"
          body="Record procurement intake or store transfers to track stock per location."
        />
      }
    />
  );
}

const TRANSFER_DEFAULTS: Partial<StoreTransferValues> = {
  resourceTypeId: '',
  fromStoreId: '',
  toStoreId: '',
  quantity: 1,
  batchCode: '',
  notes: '',
};

function StoreTransferSheet({
  open,
  onClose,
  stores,
  types,
}: {
  open: boolean;
  onClose: () => void;
  stores: { id: string; name: string; city: string }[];
  types: ResourceTypeItem[];
}) {
  const form = useForm<StoreTransferValues>({
    resolver: zodFormResolver(StoreTransferSchema),
    defaultValues: TRANSFER_DEFAULTS,
  });

  const transfer = useApiMutation(
    // The resolver has already validated (and coerced) these values with StoreTransferSchema.
    (values: StoreTransferValues) => api.post('/resources/transfers', values),
    {
      invalidate: writes.resources(),
      success: 'Store transfer recorded',
      onSuccess: () => {
        form.reset(TRANSFER_DEFAULTS);
        onClose();
      },
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Transfer stock between stores"
      description="Atomically debits the source store balance and credits the destination store balance using paired StockMovement entries."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="store-transfer-form" loading={transfer.isPending}>
            Execute transfer
          </Button>
        </>
      }
    >
      <form
        id="store-transfer-form"
        onSubmit={form.handleSubmit((v) => transfer.mutate(v))}
        className="space-y-4"
      >
        <Field label="Resource type" required error={form.formState.errors.resourceTypeId?.message}>
          <Select
            placeholder="Select commodity / pack"
            options={types.map((t) => ({ value: t.id, label: `${t.code}: ${t.name} (${t.unit})` }))}
            {...form.register('resourceTypeId')}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From store" required error={form.formState.errors.fromStoreId?.message}>
            <Select
              placeholder="Source store"
              options={stores.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
              {...form.register('fromStoreId')}
            />
          </Field>
          <Field label="To store" required error={form.formState.errors.toStoreId?.message}>
            <Select
              placeholder="Destination store"
              options={stores.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
              {...form.register('toStoreId')}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quantity" required error={form.formState.errors.quantity?.message}>
            <Input type="number" step="0.01" min="0" {...form.register('quantity')} />
          </Field>
          <Field label="Batch code (optional)" error={form.formState.errors.batchCode?.message}>
            <Input {...form.register('batchCode')} placeholder="AGH-2026-11-SER-04" />
          </Field>
        </div>
        <Field label="Vehicle / dispatch notes" error={form.formState.errors.notes?.message}>
          <Input {...form.register('notes')} placeholder="E-waybill or tempo number" />
        </Field>
      </form>
    </Sheet>
  );
}

export function BatchGenealogyTab({ initialBatch }: { initialBatch?: string }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(initialBatch ?? '');
  const [queryBatch, setQueryBatch] = useState(initialBatch ?? '');
  // Remounts the result's boundary. Once a trace has failed (an unknown code is a 404, which offers
  // no "Try again"), the boundary keeps showing that failure until it is reset: a new code alone
  // doesn't reset it.
  const [attempt, setAttempt] = useState(0);
  const [isPending, startTransition] = useTransition();
  const batchCode = queryBatch.trim();

  // In a transition, so the current trace stays on screen (dimmed) while the next one loads.
  const trace = (code: string) => {
    const shown = qc.getQueryState(resourceQueries.batchTrace(batchCode).queryKey);
    const failed = shown?.status === 'error' && shown.data === undefined;
    startTransition(() => {
      if (failed) setAttempt((n) => n + 1);
      setQueryBatch(code);
    });
  };

  return (
    <div className="space-y-5">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          trace(draft.trim());
        }}
      >
        <div className="w-80">
          <Field label="Trace batch code (recall & parent/child lot lookup)">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. AGH-2026-11-SER-04 or BATCH-2026-..."
            />
          </Field>
        </div>
        <Button type="submit" loading={isPending}>
          <Search className="size-4" aria-hidden /> Trace batch
        </Button>
      </form>

      {batchCode ? (
        <div className={cn(isPending && 'opacity-60')} aria-busy={isPending || undefined}>
          <QueryBoundary key={attempt} variant="panel" fallback={<BatchTraceSkeleton />}>
            <BatchTrace
              batchCode={batchCode}
              onTrace={(code) => {
                setDraft(code);
                trace(code);
              }}
            />
          </QueryBoundary>
        </div>
      ) : (
        <EmptyState
          title="Enter a batch code to inspect genealogy"
          body="Trace raw farm lots through milling into retail packs, see which stores received a batch, and review linked NABL lab test results."
        />
      )}
    </div>
  );
}

function BatchTraceSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <PanelSkeleton />
      <PanelSkeleton />
    </div>
  );
}

function BatchTrace({
  batchCode,
  onTrace,
}: {
  batchCode: string;
  onTrace: (code: string) => void;
}) {
  const { data } = useSuspenseQuery(resourceQueries.batchTrace(batchCode));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title={`Batch ${data.batch.batchCode}`}>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-ink-500">Stage</dt>
            <dd className="font-medium">{data.batch.stage}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Commodity</dt>
            <dd className="font-medium">{data.batch.resourceType.name}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Quantity</dt>
            <dd className="font-medium tabular-nums">{formatNumber(data.batch.quantityKg)} kg</dd>
          </div>
          <div>
            <dt className="text-ink-500">GI eligibility</dt>
            <dd>
              <Badge tone={data.batch.giEligible ? 'accent' : 'neutral'}>
                {data.batch.giEligible ? 'GI Eligible' : 'Standard'}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-ink-500">Source FPO</dt>
            <dd>{data.batch.fpo?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Store / Hub</dt>
            <dd>{data.batch.store?.name ?? '—'}</dd>
          </div>
        </dl>
      </Panel>

      <Panel title="Stores supplied (recall scope)">
        {data.storesSupplied.length ? (
          <ul className="divide-y divide-ink-100 text-sm">
            {data.storesSupplied.map((s, idx) => (
              <li key={`${s.storeId}-${idx}`} className="flex items-center justify-between py-2">
                <span className="font-medium">{s.storeName}</span>
                <span className="tabular-nums text-ink-600">
                  {formatNumber(s.quantity)} units · {formatDate(s.occurredAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">No store dispatches linked to this batch code yet.</p>
        )}
      </Panel>

      <Panel title="Upstream parent lots">
        {data.upstream.length ? (
          <ul className="space-y-2 text-sm">
            {data.upstream.map((u) => (
              <li
                key={u.id}
                className="flex items-center justify-between rounded border border-ink-200 px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onTrace(u.batchCode)}
                  className="font-medium text-neel-700 hover:underline"
                >
                  {u.batchCode} ({u.stage})
                </button>
                <span className="tabular-nums">{formatNumber(u.quantityKg)} kg</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">No upstream parent batches (origin raw lot).</p>
        )}
      </Panel>

      <Panel title="Downstream child batches & lab status">
        {data.downstream.length ? (
          <ul className="mb-4 space-y-2 text-sm">
            {data.downstream.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between rounded border border-ink-200 px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onTrace(d.batchCode)}
                  className="font-medium text-neel-700 hover:underline"
                >
                  {d.batchCode} ({d.stage})
                </button>
                <span className="tabular-nums">{formatNumber(d.quantityKg)} kg</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-3 text-sm text-ink-500">No downstream child batches yet.</p>
        )}
        {data.labReport && (
          <div className="rounded border border-dhaan-200 bg-dhaan-50/50 p-3 text-xs">
            <p className="font-medium text-ink-900">
              NABL Report {data.labReport.reportNumber} ({data.labReport.status})
            </p>
            <p className="mt-1 text-ink-700">{data.labReport.summaryEn}</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
