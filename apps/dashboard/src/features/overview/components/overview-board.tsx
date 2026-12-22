'use client';

import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInrCompact, formatNumber, formatQty, humanize } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { NetworkMap } from '@/features/network-map/components/network-map';
import { ButtonLink } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Panel, StatBand } from '@/shared/components/ui/misc';
import { describeError } from '@/core/api/client';
import { canWrite, useSession } from '@/core/api/queries';
import { monthLabel, timeAgo } from '@/core/utils/format';
import { dashboardQueries } from '@/features/overview/api/dashboard.queries';
import { useQuery } from '@tanstack/react-query';

/** Sourcing network overview: KPI summary band, interactive India network map, request charts and alerts. */
export function OverviewBoard() {
  const { data: user } = useSession();
  const { data, isLoading, error } = useQuery({
    ...dashboardQueries.overview(),
    refetchInterval: 120_000,
  });

  const k = data?.kpis;
  // A failed background refresh keeps showing the last figures; only a failed first load hides them.
  const failed = !!error && !data;

  return (
    <>
      <PageHeader
        title="Sourcing network"
        description="Where Agahani buys, mills and sells, and what farmers need from us right now."
        actions={
          canWrite(user) && (
            <>
              <ButtonLink href="/requests?new=1" variant="secondary">
                Log a request
              </ButtonLink>
              <ButtonLink href="/farmers/new">Add farmer</ButtonLink>
            </>
          )
        }
      />

      {failed ? (
        // The map loads on its own, so a failed summary must not take it down with it.
        <div
          role="alert"
          className="mb-6 rounded-lg border border-sindoor-200 bg-sindoor-50 px-4 py-3 text-sm text-sindoor-800"
        >
          The summary figures could not be loaded. {describeError(error)}
        </div>
      ) : (
        <StatBand
          className="mb-6"
          items={[
            {
              label: 'Farmers',
              value: isLoading ? '…' : formatNumber(k?.farmers.total),
              sub:
                k &&
                `${formatNumber(k.farmers.active)} active, ${k.farmers.total ? Math.round((k.farmers.women / k.farmers.total) * 100) : 0}% women`,
            },
            {
              label: 'FPO partners',
              value: isLoading ? '…' : formatNumber(k?.fpos.partners),
              sub: k && `${formatNumber(k.fpos.members)} members, ${k.fpos.inPipeline} in pipeline`,
            },
            {
              label: 'Stores open',
              value: isLoading ? '…' : formatNumber(k?.stores.operational),
              sub: k && `${k.stores.upcoming} upcoming`,
            },
            {
              label: 'Open requests',
              value: isLoading ? '…' : formatNumber(k?.requests.open),
              sub: k && `${k.requests.urgent} urgent, ${k.requests.overdue} overdue`,
              tone: k && k.requests.overdue > 0 ? 'danger' : 'default',
            },
            {
              label: 'Help delivered',
              value: isLoading
                ? '…'
                : formatInrCompact(
                    (k?.assistance.economicInr ?? 0) + (k?.assistance.inKindValueInr ?? 0),
                  ),
              sub: k && `${formatNumber(k.assistance.farmersHelped)} farmers helped`,
            },
            {
              label: 'Stock alerts',
              value: isLoading ? '…' : formatNumber(k?.resources.alerts),
              sub: k && `Stock worth ${formatInrCompact(k.resources.stockValueInr)}`,
              tone: k && k.resources.alerts > 0 ? 'warning' : 'default',
            },
          ]}
        />
      )}

      <section className="mb-6" aria-labelledby="map-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="map-heading" className="font-semibold text-ink-900">
              Field map: farms, land parcels, FPO quality &amp; mandis
            </h2>
            <p className="text-xs text-ink-500">
              Consented farmer locations only · Zoom into blocks &amp; field parcels or find a
              farmer by mobile number.
            </p>
          </div>
          <Link href="/insights" className="text-xs font-medium text-neel-700 hover:underline">
            View national state overview &amp; Where next →
          </Link>
        </div>
        <NetworkMap />
      </section>

      {!failed && (
        <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-4">
          <Panel title="Requests opened and resolved" className="lg:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(data?.requestTrend ?? []).map((r) => ({
                    ...r,
                    label: monthLabel(r.month),
                  }))}
                  margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
                >
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 13 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 13 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#FDF7E7' }}
                    contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 14 }}
                  />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 13 }} />
                  <Bar
                    dataKey="opened"
                    name="Opened"
                    fill="#C2321E"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="resolved"
                    name="Resolved"
                    fill="#2F6B3A"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {k?.requests.avgResolutionHours != null && (
              <p className="mt-2 text-sm text-ink-500">
                Requests resolved in the last 90 days took{' '}
                {Math.round((k.requests.avgResolutionHours / 24) * 10) / 10} days on average.
              </p>
            )}
          </Panel>

          <Panel
            title="What farmers are asking for"
            action={
              <Link href="/requests" className="text-sm text-neel-700 hover:underline">
                All requests
              </Link>
            }
          >
            {data?.requestsByCategory.length ? (
              <ul className="space-y-2.5">
                {data.requestsByCategory.slice(0, 7).map((c) => {
                  const top = data.requestsByCategory[0]!.open;
                  return (
                    <li key={c.category}>
                      <div className="flex justify-between text-sm">
                        <span>{humanize(c.category)}</span>
                        <span className="tabular-nums text-ink-600">{c.open}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-ink-100">
                        <div
                          className="h-full rounded-full bg-sindoor-500"
                          style={{ width: `${(c.open / top) * 100}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">No open requests.</p>
            )}
          </Panel>

          <Panel
            title="Stock below requirement"
            action={
              <Link href="/resources" className="text-sm text-neel-700 hover:underline">
                Resource audit
              </Link>
            }
          >
            {data?.stockAlerts.length ? (
              <ul className="divide-y divide-ink-100">
                {data.stockAlerts.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{s.name}</p>
                      <p className="text-[13px] text-ink-500">
                        {formatQty(s.currentStock, s.unit)} of{' '}
                        {formatQty(s.requiredQuantity, s.unit)}
                      </p>
                    </div>
                    <StatusBadge value={s.health === 'LOW' ? 'LOW_STOCK' : s.health} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">
                Every resource type is above its reorder level.
              </p>
            )}
          </Panel>

          <Panel title="Recent activity" className="lg:col-span-2 2xl:col-span-4">
            {data?.recentActivity.length ? (
              <ol className="grid gap-x-8 sm:grid-cols-2">
                {data.recentActivity.map((a) => (
                  <li key={a.id} className="flex gap-3 border-b border-ink-100 py-2.5">
                    <span
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-haldi-500"
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="text-sm text-ink-900">{a.summary}</p>
                      <p className="text-[13px] text-ink-500">
                        {a.actor?.name ?? 'Website'}, {timeAgo(a.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-500">
                Activity appears here as your team adds farmers, logs requests and records help.
              </p>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
