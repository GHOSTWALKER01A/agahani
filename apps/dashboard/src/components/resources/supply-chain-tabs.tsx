'use client';

import { useState } from 'react';
import { ArrowRightLeft, Search } from 'lucide-react';
import {
  formatNumber,
  formatQty,
  type BatchGenealogyResult,
  type ResourceTypeItem,
  type StockBalanceItem,
} from '@agahani/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState, Panel } from '@/components/ui/misc';
import { DataTable, type Column } from '@/components/ui/table';
import { api, qs } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useApi, useApiMutation, useStoresLookup } from '@/lib/queries';

export function StoreBalancesTab({ writer, types }: { writer: boolean; types: ResourceTypeItem[] }) {
  const [storeId, setStoreId] = useState('');
  const [transferOpen, setTransferOpen] = useState(false);
  const { data: stores } = useStoresLookup();
  const { data, isLoading, error } = useApi<StockBalanceItem[]>(
    ['stock-balances', storeId],
    `/resources/balances${qs({ storeId })}`,
  );

  const columns: Column<StockBalanceItem>[] = [
    { key: 'store', header: 'Store / Warehouse', cell: (r) => <span><span className="font-medium">{r.storeName}</span><span className="block text-xs text-ink-500">{r.storeCity}</span></span> },
    { key: 'resource', header: 'Resource type', cell: (r) => <span><span className="font-medium">{r.resourceTypeName}</span><span className="block text-xs text-ink-500">{r.resourceTypeCode}</span></span> },
    { key: 'qty', header: 'Balance on hand', align: 'right', cell: (r) => <span className="font-medium tabular-nums">{formatQty(r.quantity, r.unit)}</span> },
    { key: 'updated', header: 'Last moved', cell: (r) => formatDate(r.updatedAt) },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="w-64">
          <Select
            aria-label="Filter by store"
            placeholder="All stores"
            options={(stores?.items ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          />
        </div>
        {writer && (
          <Button onClick={() => setTransferOpen(true)}>
            <ArrowRightLeft className="size-4" aria-hidden /> Transfer between stores
          </Button>
        )}
      </div>

      <DataTable
        caption="Per-store stock balances"
        columns={columns}
        rows={data}
        rowKey={(r) => r.id}
        loading={isLoading}
        error={error?.message}
        empty={<EmptyState title="No store-level balances yet" body="Record procurement intake or store transfers to track stock per location." />}
      />

      <StoreTransferSheet
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        stores={stores?.items ?? []}
        types={types}
      />
    </>
  );
}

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
  const [resourceTypeId, setResourceTypeId] = useState('');
  const [fromStoreId, setFromStoreId] = useState('');
  const [toStoreId, setToStoreId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [notes, setNotes] = useState('');

  const transfer = useApiMutation(
    () =>
      api.post('/resources/transfers', {
        resourceTypeId,
        fromStoreId,
        toStoreId,
        quantity: Number(quantity),
        ...(batchCode.trim() && { batchCode: batchCode.trim() }),
        ...(notes.trim() && { notes: notes.trim() }),
      }),
    {
      invalidate: [['stock-balances'], ['resource-types'], ['movements'], ['activity']],
      success: 'Store transfer recorded',
      onSuccess: () => {
        setQuantity('');
        setBatchCode('');
        setNotes('');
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
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            loading={transfer.isPending}
            disabled={!resourceTypeId || !fromStoreId || !toStoreId || fromStoreId === toStoreId || Number(quantity) <= 0}
            onClick={() => transfer.mutate(undefined)}
          >
            Execute transfer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Resource type" required>
          <Select
            placeholder="Select commodity / pack"
            options={types.map((t) => ({ value: t.id, label: `${t.code}: ${t.name} (${t.unit})` }))}
            value={resourceTypeId}
            onChange={(e) => setResourceTypeId(e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From store" required>
            <Select
              placeholder="Source store"
              options={stores.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
              value={fromStoreId}
              onChange={(e) => setFromStoreId(e.target.value)}
            />
          </Field>
          <Field label="To store" required>
            <Select
              placeholder="Destination store"
              options={stores.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))}
              value={toStoreId}
              onChange={(e) => setToStoreId(e.target.value)}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quantity" required>
            <Input type="number" step="0.01" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Batch code (optional)">
            <Input value={batchCode} onChange={(e) => setBatchCode(e.target.value)} placeholder="AGH-2026-11-SER-04" />
          </Field>
        </div>
        <Field label="Vehicle / dispatch notes">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="E-waybill or tempo number" />
        </Field>
      </div>
    </Sheet>
  );
}

export function BatchGenealogyTab({ initialBatch }: { initialBatch?: string }) {
  const [draft, setDraft] = useState(initialBatch ?? '');
  const [queryBatch, setQueryBatch] = useState(initialBatch ?? '');

  const { data, isFetching, error } = useApi<BatchGenealogyResult>(
    ['batch-trace', queryBatch],
    queryBatch.trim() ? `/resources/batches/${encodeURIComponent(queryBatch.trim())}/trace` : null,
  );

  return (
    <div className="space-y-5">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQueryBatch(draft.trim());
        }}
      >
        <div className="w-80">
          <Field label="Trace batch code (recall & parent/child lot lookup)">
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. AGH-2026-11-SER-04 or BATCH-2026-..." />
          </Field>
        </div>
        <Button type="submit" loading={isFetching}>
          <Search className="size-4" aria-hidden /> Trace batch
        </Button>
      </form>

      {!queryBatch && (
        <EmptyState
          title="Enter a batch code to inspect genealogy"
          body="Trace raw farm lots through milling into retail packs, see which stores received a batch, and review linked NABL lab test results."
        />
      )}

      {error && <EmptyState title="Batch trace lookup failed" body={error.message} />}

      {data && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title={`Batch ${data.batch.batchCode}`}>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-ink-500">Stage</dt><dd className="font-medium">{data.batch.stage}</dd></div>
              <div><dt className="text-ink-500">Commodity</dt><dd className="font-medium">{data.batch.resourceType.name}</dd></div>
              <div><dt className="text-ink-500">Quantity</dt><dd className="font-medium tabular-nums">{formatNumber(data.batch.quantityKg)} kg</dd></div>
              <div><dt className="text-ink-500">GI eligibility</dt><dd><Badge tone={data.batch.giEligible ? 'accent' : 'neutral'}>{data.batch.giEligible ? 'GI Eligible' : 'Standard'}</Badge></dd></div>
              <div><dt className="text-ink-500">Source FPO</dt><dd>{data.batch.fpo?.name ?? '—'}</dd></div>
              <div><dt className="text-ink-500">Store / Hub</dt><dd>{data.batch.store?.name ?? '—'}</dd></div>
            </dl>
          </Panel>

          <Panel title="Stores supplied (recall scope)">
            {data.storesSupplied.length ? (
              <ul className="divide-y divide-ink-100 text-sm">
                {data.storesSupplied.map((s, idx) => (
                  <li key={`${s.storeId}-${idx}`} className="flex items-center justify-between py-2">
                    <span className="font-medium">{s.storeName}</span>
                    <span className="tabular-nums text-ink-600">{formatNumber(s.quantity)} units · {formatDate(s.occurredAt)}</span>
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
                  <li key={u.id} className="flex items-center justify-between rounded border border-ink-200 px-3 py-2">
                    <button type="button" onClick={() => { setDraft(u.batchCode); setQueryBatch(u.batchCode); }} className="font-medium text-neel-700 hover:underline">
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
                  <li key={d.id} className="flex items-center justify-between rounded border border-ink-200 px-3 py-2">
                    <button type="button" onClick={() => { setDraft(d.batchCode); setQueryBatch(d.batchCode); }} className="font-medium text-neel-700 hover:underline">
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
      )}
    </div>
  );
}
