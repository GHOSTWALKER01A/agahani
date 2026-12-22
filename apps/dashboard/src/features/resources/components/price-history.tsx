'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoaderCircle } from 'lucide-react';
import { STATE_NAME, formatInr, humanize, type MarketBoardRow } from '@agahani/shared';
import { describeError } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { Sheet } from '@/shared/components/ui/sheet';
import { resourceQueries } from '@/features/resources/api/resources.queries';
import { useQuery } from '@tanstack/react-query';

export function PriceHistorySheet({
  row,
  onClose,
}: {
  row: MarketBoardRow | null;
  onClose: () => void;
}) {
  const id = row?.resourceType.id;
  const { data, isLoading, error } = useQuery({
    ...resourceQueries.priceHistory(id ?? ''),
    enabled: !!id,
  });
  const byDate = new Map<string, number[]>();
  for (const p of data ?? []) {
    const d = p.priceDate.slice(0, 10);
    byDate.set(d, [...(byDate.get(d) ?? []), p.modalPriceInr]);
  }
  const series = [...byDate.entries()].map(([d, xs]) => ({
    date: d,
    label: formatDate(d),
    modal: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length),
  }));

  return (
    <Sheet
      open={!!row}
      onClose={onClose}
      title={row ? row.resourceType.name : 'Price history'}
      description={
        row &&
        `${row.resourceType.code}, ${row.resourceType.product.name}. Modal price per quintal, last 90 days.`
      }
      wide
    >
      {error && !data ? (
        <p role="alert" className="text-sindoor-700">
          Price history could not be loaded. {describeError(error)}
        </p>
      ) : isLoading ? (
        <LoaderCircle
          className="mx-auto mt-16 size-6 animate-spin text-ink-500"
          aria-label="Loading"
        />
      ) : !data?.length ? (
        <p className="text-ink-600">No prices recorded in the last 90 days.</p>
      ) : (
        <div className="space-y-6">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                <CartesianGrid vertical={false} stroke="#EFEDE9" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7A716A', fontSize: 12 }}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v: number) => `₹${(v / 1000).toFixed(1)}k`}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7A716A', fontSize: 12 }}
                  domain={['auto', 'auto']}
                  width={56}
                />
                <Tooltip
                  formatter={(v) => [`${formatInr(Number(v))}/qtl`, 'Modal price']}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 14 }}
                />
                <Line
                  type="monotone"
                  dataKey="modal"
                  stroke="#1F2E5A"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#E0A21B', stroke: '#1F2E5A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {row?.ourAvgCostPerQuintal != null && (
            <p className="text-sm text-ink-600">
              Agahani’s weighted average cost for this type works out to{' '}
              {formatInr(row.ourAvgCostPerQuintal)} per quintal.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-[13px] text-ink-500">
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Market</th>
                  <th className="py-2 text-right font-medium">Min</th>
                  <th className="py-2 text-right font-medium">Modal</th>
                  <th className="py-2 text-right font-medium">Max</th>
                  <th className="py-2 pl-4 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                {[...data]
                  .reverse()
                  .slice(0, 30)
                  .map((p) => (
                    <tr key={p.id} className="border-b border-ink-100">
                      <td className="py-2">{formatDate(p.priceDate)}</td>
                      <td className="py-2">
                        {p.market}, {STATE_NAME[p.stateCode]}
                      </td>
                      <td className="py-2 text-right">{formatInr(p.minPriceInr)}</td>
                      <td className="py-2 text-right font-medium">{formatInr(p.modalPriceInr)}</td>
                      <td className="py-2 text-right">{formatInr(p.maxPriceInr)}</td>
                      <td className="py-2 pl-4 text-ink-600">{humanize(p.source)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Sheet>
  );
}
