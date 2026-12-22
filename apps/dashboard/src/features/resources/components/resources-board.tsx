'use client';

import { Fragment, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, RefreshCw } from 'lucide-react';
import {
  STATE_NAME,
  formatInr,
  formatInrCompact,
  formatNumber,
  formatQty,
  fullName,
  humanize,
  type MarketBoardRow,
  type ResourceTypeItem,
  type StockMovementItem,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Badge, StatusBadge } from '@/shared/components/ui/badge';
import { Input, Select } from '@/shared/components/ui/input';
import { Segmented } from '@/shared/components/ui/segmented';
import { Switch } from '@/shared/components/ui/chips';
import { EmptyState, Meter, SearchInput, StatBand } from '@/shared/components/ui/misc';
import { PanelSkeleton, StatBandSkeleton, TableSkeleton } from '@/shared/components/ui/skeletons';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { MovementForm, PriceForm, ProductForm, ResourceTypeForm } from './resource-forms';
import { PriceHistorySheet } from './price-history';
import { BatchGenealogyTab, StoreBalancesTab } from './supply-chain-tabs';
import { api } from '@/core/api/client';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import {
  useProducts,
  useResourceTypes,
  resourceQueries,
} from '@/features/resources/api/resources.queries';
import { formatDate, timeAgo } from '@/core/utils/format';
import { useNow } from '@/core/hooks/use-now';
import { cn } from '@/core/utils/cn';
import { OPT } from '@/core/utils/options';
import { useUrlFilters } from '@/core/router/url-state';
import { writes } from '@/core/api/invalidation';
import { useSuspenseQuery } from '@tanstack/react-query';

const DEFAULTS = {
  tab: 'stock',
  batch: '',
  search: '',
  productId: '',
  stage: '',
  shortfall: '',
  ledgerType: '',
  ledgerTypeId: '',
  from: '',
  to: '',
  page: '1',
};

type Panel =
  | { kind: 'product' }
  | { kind: 'type'; editing?: ResourceTypeItem }
  | { kind: 'movement'; typeId?: string }
  | { kind: 'price'; typeId?: string }
  | null;

type Filters = typeof DEFAULTS;

/** The Stock tab's filters, as the resource-types request takes them. Pass `applied` filters. */
const typeParams = (a: Filters) => ({
  productId: a.productId,
  stage: a.stage,
  search: a.search,
  belowReorder: a.shortfall === '1',
});

/** Resource audit workspace covering stock position, store transfers, batch genealogy, mandi prices and stock ledger. */
export function ResourcesBoard() {
  const { data: user } = useSession();
  // Controls follow `f`; queries follow `applied`, so a filter change keeps the current rows
  // (dimmed) until the new ones have loaded.
  const [f, set, { applied, isPending }] = useUrlFilters(DEFAULTS);
  const [panel, setPanel] = useState<Panel>(null);
  const [history, setHistory] = useState<MarketBoardRow | null>(null);
  // Only fills the resource-type pickers on the store and ledger tabs. Same request as the summary
  // and the Stock tab, which read it with useSuspenseQuery.
  const { data: types } = useResourceTypes(typeParams(applied));
  const writer = canWrite(user);
  const admin = isAdmin(user);

  return (
    <>
      <PageHeader
        title="Resource audit"
        description="What Agahani has, what it needs, and what the mandis are paying, for every type of every product."
        actions={
          <>
            {admin && (
              <Button variant="ghost" onClick={() => setPanel({ kind: 'product' })}>
                Add product
              </Button>
            )}
            {admin && (
              <Button variant="secondary" onClick={() => setPanel({ kind: 'type' })}>
                Add resource type
              </Button>
            )}
            {writer && (
              <Button onClick={() => setPanel({ kind: 'movement' })}>Record stock movement</Button>
            )}
          </>
        }
      />

      {/* The summary loads on its own, so a failure there never takes the tabs down. */}
      <div className="mb-6">
        <QueryBoundary variant="panel" fallback={<StatBandSkeleton count={5} />}>
          <ResourceSummary applied={applied} />
        </QueryBoundary>
      </div>

      <div className="mb-4">
        <Segmented
          label="View"
          value={f.tab}
          onChange={(tab) => set({ tab })}
          options={[
            { value: 'stock', label: 'Stock position' },
            { value: 'stores', label: 'By store & transfers' },
            { value: 'batches', label: 'Batch genealogy' },
            { value: 'prices', label: 'Market prices' },
            { value: 'ledger', label: 'Stock ledger' },
          ]}
        />
      </div>

      {/* Each tab loads, and fails, on its own: switching shows that tab's skeleton. */}
      {f.tab === 'stock' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton rows={8} />}>
          <StockTab
            f={f}
            set={set}
            applied={applied}
            isPending={isPending}
            writer={writer}
            admin={admin}
            onMove={(typeId) => setPanel({ kind: 'movement', typeId })}
            onEdit={(t) => setPanel({ kind: 'type', editing: t })}
          />
        </QueryBoundary>
      )}
      {f.tab === 'stores' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
          <StoreBalancesTab writer={writer} types={types?.items ?? []} />
        </QueryBoundary>
      )}
      {f.tab === 'batches' && (
        <QueryBoundary variant="panel" fallback={<PanelSkeleton lines={6} />}>
          <BatchGenealogyTab initialBatch={f.batch} />
        </QueryBoundary>
      )}
      {f.tab === 'prices' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
          <PricesTab
            writer={writer}
            admin={admin}
            onAdd={() => setPanel({ kind: 'price' })}
            onOpen={setHistory}
          />
        </QueryBoundary>
      )}
      {f.tab === 'ledger' && (
        <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
          <LedgerTab
            f={f}
            set={set}
            applied={applied}
            isPending={isPending}
            types={types?.items ?? []}
          />
        </QueryBoundary>
      )}

      <ProductForm open={panel?.kind === 'product'} onClose={() => setPanel(null)} />
      <ResourceTypeForm
        open={panel?.kind === 'type'}
        onClose={() => setPanel(null)}
        editing={panel?.kind === 'type' ? panel.editing : null}
      />
      <MovementForm
        open={panel?.kind === 'movement'}
        onClose={() => setPanel(null)}
        resourceTypeId={panel?.kind === 'movement' ? panel.typeId : undefined}
      />
      <PriceForm
        open={panel?.kind === 'price'}
        onClose={() => setPanel(null)}
        resourceTypeId={panel?.kind === 'price' ? panel.typeId : undefined}
      />
      <PriceHistorySheet row={history} onClose={() => setHistory(null)} />
    </>
  );
}

/** Totals for the resource types the Stock filters select, shown above every tab. */
function ResourceSummary({ applied }: { applied: Filters }) {
  const s = useSuspenseQuery(resourceQueries.types(typeParams(applied))).data.summary;
  return (
    <StatBand
      className="xl:grid-cols-5"
      items={[
        {
          label: 'Resource types',
          value: formatNumber(s.typeCount),
          sub: 'Active, in this view',
        },
        {
          label: 'Stock value',
          value: formatInrCompact(s.stockValueInr),
          sub: 'At weighted average cost',
        },
        {
          label: 'Short of requirement',
          value: s.shortfallTypes,
          tone: s.shortfallTypes ? 'warning' : 'default',
        },
        {
          label: 'Critical',
          value: s.critical,
          sub: 'Below half the reorder level',
          tone: s.critical ? 'danger' : 'default',
        },
        {
          label: 'Out of stock',
          value: s.outOfStock,
          tone: s.outOfStock ? 'danger' : 'default',
        },
      ]}
    />
  );
}

const healthTone = (h: string) =>
  (h === 'OK' ? 'success' : h === 'LOW' ? 'warning' : 'danger') as 'success' | 'warning' | 'danger';

function StockTab({
  f,
  set,
  applied,
  isPending,
  writer,
  admin,
  onMove,
  onEdit,
}: {
  f: Filters;
  set: (p: Partial<Filters>) => void;
  applied: Filters;
  isPending: boolean;
  writer: boolean;
  admin: boolean;
  onMove: (id: string) => void;
  onEdit: (t: ResourceTypeItem) => void;
}) {
  const now = useNow();
  // Lookup for the product filter: never holds up the table.
  const { data: products } = useProducts();
  const { data: types, isFetching } = useSuspenseQuery(resourceQueries.types(typeParams(applied)));
  const busy = isPending || isFetching;
  const groups = new Map<
    string,
    { name: string; nameHi: string | null; rows: ResourceTypeItem[] }
  >();
  for (const t of types.items) {
    const g = groups.get(t.product.id) ?? {
      name: t.product.name,
      nameHi: t.product.nameHi,
      rows: [],
    };
    g.rows.push(t);
    groups.set(t.product.id, g);
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Search resource types"
          value={f.search}
          onChange={(search) => set({ search })}
          placeholder="Type ID, name, variety or product"
        />
        <div className="w-44">
          <Select
            aria-label="Product"
            options={(products ?? []).map((p) => ({ value: p.id, label: p.name }))}
            placeholder="All products"
            value={f.productId}
            onChange={(e) => set({ productId: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label="Stage"
            options={OPT.stage}
            placeholder="All stages"
            value={f.stage}
            onChange={(e) => set({ stage: e.target.value })}
          />
        </div>
        <Switch
          id="shortfall-only"
          checked={f.shortfall === '1'}
          onChange={(v) => set({ shortfall: v ? '1' : '' })}
          label="Only show what needs restocking"
        />
      </div>
      <div className="overflow-x-auto rounded-lg border border-ink-200 bg-white">
        <table
          className="w-full min-w-[1080px] text-left text-[14.5px]"
          aria-busy={busy || undefined}
        >
          <caption className="sr-only">Stock position by product and resource type</caption>
          <thead>
            <tr className="border-b border-ink-200 bg-ink-50/70 text-[13px] text-ink-600">
              <th scope="col" className="px-4 py-2.5 font-medium">
                Type ID
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Resource type
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                In stock
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Required
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                To add
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Coverage
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Avg cost
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Mandi modal
              </th>
              <th scope="col" className="px-4 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={cn(busy && 'opacity-60')}>
            {!groups.size ? (
              <tr>
                <td colSpan={10} className="py-12">
                  <EmptyState
                    title={applied.shortfall ? 'Nothing needs restocking' : 'No resource types yet'}
                    body={
                      applied.shortfall
                        ? 'Every type is at or above its required quantity.'
                        : 'Add a product, then the varieties, grades and pack sizes under it.'
                    }
                  />
                </td>
              </tr>
            ) : (
              [...groups.entries()].map(([pid, g]) => (
                <Fragment key={pid}>
                  <tr className="border-b border-ink-200 bg-haldi-50/60">
                    <th
                      scope="rowgroup"
                      colSpan={10}
                      className="px-4 py-2 text-left font-semibold text-neel-900"
                    >
                      {g.name}{' '}
                      {g.nameHi && (
                        <span lang="hi" className="ml-1 font-normal text-ink-600">
                          {g.nameHi}
                        </span>
                      )}
                      <span className="ml-2 text-[13px] font-normal text-ink-500">
                        {g.rows.length} type{g.rows.length === 1 ? '' : 's'}
                      </span>
                    </th>
                  </tr>
                  {g.rows.map((t) => (
                    <tr key={t.id} className="border-b border-ink-100 last:border-0">
                      <td className="px-4 py-3 align-top whitespace-nowrap text-ink-600">
                        {t.code}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-ink-900">{t.name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-500">
                          <StatusBadge value={t.stage} />
                          {[t.variety, t.grade, t.packSizeKg && `${t.packSizeKg} kg pack`]
                            .filter(Boolean)
                            .join(', ')}
                          {t.giIndication !== 'NONE' && <Badge tone="accent">GI</Badge>}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right align-top font-medium tabular-nums">
                        {formatQty(t.currentStock, t.unit)}
                        <span className="block text-[13px] font-normal text-ink-500">
                          {t.lastMovementAt
                            ? `moved ${timeAgo(t.lastMovementAt, now)}`
                            : 'no movements'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums">
                        {formatQty(t.requiredQuantity, t.unit)}
                        <span className="block text-[13px] text-ink-500">
                          reorder at {formatNumber(t.reorderLevel)}
                        </span>
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3 text-right align-top tabular-nums',
                          t.shortfall > 0 ? 'font-medium text-sindoor-700' : 'text-ink-400',
                        )}
                      >
                        {t.shortfall > 0 ? formatQty(t.shortfall, t.unit) : '—'}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <Meter value={t.coveragePct} tone={healthTone(t.health)} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StatusBadge value={t.health === 'LOW' ? 'LOW_STOCK' : t.health} />
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums">
                        {t.avgCostInr != null ? formatInr(t.avgCostInr, true) : '—'}
                        <span className="block text-[13px] text-ink-500">
                          per {humanize(t.unit)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right align-top tabular-nums">
                        {t.latestPrice ? (
                          <>
                            <span>{formatInr(t.latestPrice.modalPriceInr)}</span>
                            <ChangeTag pct={t.latestPrice.changePct} />
                          </>
                        ) : (
                          <span className="text-ink-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                        {writer && (
                          <Button size="sm" variant="secondary" onClick={() => onMove(t.id)}>
                            Move stock
                          </Button>
                        )}
                        {admin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onEdit(t)}
                            className="ml-1"
                          >
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-ink-500">
        “To add” is the required quantity minus what is in stock. Mandi prices are per quintal.
      </p>
    </>
  );
}

function ChangeTag({ pct }: { pct: number | null }) {
  if (pct === null || pct === 0)
    return <span className="block text-[13px] text-ink-500">no change</span>;
  const up = pct > 0;
  return (
    <span
      className={cn(
        'flex items-center justify-end gap-0.5 text-[13px]',
        up ? 'text-sindoor-700' : 'text-dhaan-700',
      )}
    >
      {up ? (
        <ArrowUpRight className="size-3.5" aria-hidden />
      ) : (
        <ArrowDownRight className="size-3.5" aria-hidden />
      )}
      {up ? '+' : ''}
      {pct}%<span className="sr-only">{up ? ' rise' : ' fall'} since the previous price</span>
    </span>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-[13px] text-ink-400">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values
    .map(
      (v, i) =>
        `${(i / (values.length - 1)) * 96 + 2},${max === min ? 14 : 26 - ((v - min) / (max - min)) * 24}`,
    )
    .join(' ');
  return (
    <svg width="100" height="28" aria-hidden className="block">
      <polyline
        points={pts}
        fill="none"
        stroke="#1F2E5A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PricesTab({
  writer,
  admin,
  onAdd,
  onOpen,
}: {
  writer: boolean;
  admin: boolean;
  onAdd: () => void;
  onOpen: (r: MarketBoardRow) => void;
}) {
  const { data } = useSuspenseQuery(resourceQueries.marketBoard());
  const sync = useApiMutation(
    () =>
      api.post<{ saved: number; recordsFetched: number; errors: string[] }>(
        '/resources/market-prices/sync',
      ),
    {
      invalidate: writes.prices(),
      success: (r) =>
        `${r.saved} new mandi price${r.saved === 1 ? '' : 's'} saved from ${r.recordsFetched} Agmarknet records${r.errors.length ? `, ${r.errors.length} lookups failed` : ''}`,
    },
  );
  const columns: Column<MarketBoardRow>[] = [
    {
      key: 'code',
      header: 'Type ID',
      cell: (r) => <span className="whitespace-nowrap text-ink-600">{r.resourceType.code}</span>,
    },
    {
      key: 'name',
      header: 'Resource type',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.resourceType.name}</span>
          <span className="block text-[13px] text-ink-500">
            {r.resourceType.product.name}, {humanize(r.resourceType.stage).toLowerCase()}
          </span>
        </span>
      ),
    },
    {
      key: 'modal',
      header: 'Modal ₹/qtl',
      align: 'right',
      cell: (r) =>
        r.latest ? (
          <span className="font-medium">
            {formatInr(r.latest.modalPriceInr)}
            <ChangeTag pct={r.latest.changePct} />
          </span>
        ) : (
          <span className="text-ink-400">No price yet</span>
        ),
    },
    {
      key: 'range',
      header: 'Min to max',
      align: 'right',
      cell: (r) =>
        r.latest ? (
          <span className="whitespace-nowrap text-ink-700">
            {formatInr(r.latest.minPriceInr)} to {formatInr(r.latest.maxPriceInr)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'ours',
      header: 'Our cost ₹/qtl',
      align: 'right',
      cell: (r) =>
        r.ourAvgCostPerQuintal != null ? (
          formatInr(r.ourAvgCostPerQuintal)
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'trend',
      header: '60-day trend',
      cell: (r) => <Sparkline values={r.history.map((h) => h.modalPriceInr)} />,
    },
    {
      key: 'where',
      header: 'Market and date',
      cell: (r) =>
        r.latest ? (
          <span>
            {r.latest.market}, {STATE_NAME[r.latest.stateCode]}
            <span className="block text-[13px] text-ink-500">
              {formatDate(r.latest.priceDate)}, {humanize(r.latest.source)}
            </span>
          </span>
        ) : (
          '—'
        ),
    },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600">
          Latest recorded price for each resource type. Select a row for its 90-day history.
        </p>
        <div className="flex gap-2">
          {admin && (
            <Button
              variant="secondary"
              loading={sync.isPending}
              onClick={() => sync.mutate(undefined)}
            >
              <RefreshCw className="size-4" aria-hidden /> Sync from Agmarknet
            </Button>
          )}
          {writer && <Button onClick={onAdd}>Add mandi price</Button>}
        </div>
      </div>
      <DataTable
        caption="Market prices by resource type"
        columns={columns}
        rows={data}
        rowKey={(r) => r.resourceType.id}
        onRowClick={onOpen}
        empty={<EmptyState title="No resource types yet" />}
      />
    </>
  );
}

function LedgerTab({
  f,
  set,
  applied,
  isPending,
  types,
}: {
  f: Filters;
  set: (p: Partial<Filters>) => void;
  applied: Filters;
  isPending: boolean;
  types: ResourceTypeItem[];
}) {
  const params = {
    resourceTypeId: applied.ledgerTypeId,
    type: applied.ledgerType,
    from: applied.from,
    to: applied.to,
    page: applied.page,
    pageSize: 30,
  };
  const { data, isFetching } = useSuspenseQuery(resourceQueries.movements(params));
  const columns: Column<StockMovementItem>[] = [
    {
      key: 'date',
      header: 'Date',
      cell: (r) => <span className="whitespace-nowrap">{formatDate(r.occurredAt)}</span>,
    },
    {
      key: 'type',
      header: 'Resource type',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.resourceType.name}</span>
          <span className="block text-[13px] text-ink-500">{r.resourceType.code}</span>
        </span>
      ),
    },
    { key: 'move', header: 'Movement', cell: (r) => humanize(r.type) },
    {
      key: 'qty',
      header: 'Quantity',
      align: 'right',
      cell: (r) => (
        <span
          className={cn(
            'font-medium tabular-nums',
            r.signedQuantity > 0 ? 'text-dhaan-700' : 'text-sindoor-700',
          )}
        >
          {r.signedQuantity > 0 ? '+' : '−'}
          {formatQty(Math.abs(r.signedQuantity), r.resourceType.unit)}
        </span>
      ),
    },
    {
      key: 'bal',
      header: 'Balance after',
      align: 'right',
      cell: (r) => formatQty(r.balanceAfter, r.resourceType.unit),
    },
    {
      key: 'batch',
      header: 'Batch',
      cell: (r) =>
        r.batchCode || r.millingDate ? (
          <span>
            {r.batchCode ?? '—'}
            {r.millingDate && (
              <span className="block text-[13px] text-ink-500">
                milled {formatDate(r.millingDate)}
              </span>
            )}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'src',
      header: 'Source or location',
      cell: (r) =>
        r.sourceFpo?.name ??
        (r.sourceFarmer
          ? fullName(r.sourceFarmer)
          : (r.store?.name ?? <span className="text-ink-400">—</span>)),
    },
    {
      key: 'cost',
      header: 'Unit cost',
      align: 'right',
      cell: (r) => (r.unitCostInr != null ? formatInr(r.unitCostInr, true) : '—'),
    },
    { key: 'by', header: 'Recorded by', cell: (r) => r.recordedBy?.name ?? '—' },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-64">
          <Select
            aria-label="Resource type"
            options={types.map((t) => ({ value: t.id, label: `${t.code}: ${t.name}` }))}
            placeholder="All resource types"
            value={f.ledgerTypeId}
            onChange={(e) => set({ ledgerTypeId: e.target.value })}
          />
        </div>
        <div className="w-56">
          <Select
            aria-label="Movement type"
            options={OPT.movement}
            placeholder="All movements"
            value={f.ledgerType}
            onChange={(e) => set({ ledgerType: e.target.value })}
          />
        </div>
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          From{' '}
          <Input
            type="date"
            className="w-40"
            value={f.from}
            onChange={(e) => set({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-600">
          to{' '}
          <Input
            type="date"
            className="w-40"
            value={f.to}
            onChange={(e) => set({ to: e.target.value })}
          />
        </label>
      </div>
      <DataTable
        caption="Stock ledger"
        columns={columns}
        rows={data.items}
        rowKey={(r) => r.id}
        loading={isPending || isFetching}
        empty={
          <EmptyState
            title="No stock movements"
            body="Inward lots, milling, packing and sales appear here once recorded."
          />
        }
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        total={data.total}
        onPage={(p) => set({ page: String(p) })}
        noun="movements"
      />
    </>
  );
}
