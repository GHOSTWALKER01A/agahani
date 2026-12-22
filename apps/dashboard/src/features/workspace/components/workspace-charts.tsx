'use client';

import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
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
import { humanize, type WorkspaceData } from '@agahani/shared';
import { EmptyState, Panel } from '@/shared/components/ui/misc';

const LOYALTY_COLORS: Record<string, string> = {
  CHAMPION: '#2E6F40',
  RISING: '#2B87D1',
  AT_RISK: '#B43C2D',
  OCCASIONAL: '#E0A21B',
  NEW: '#1F2E5A',
  DORMANT: '#7A716A',
};

export function WorkspaceCharts({ data }: { data: WorkspaceData }) {
  const { overview, leads, farmers, procurement } = data;

  return (
    <>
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
            <EmptyState
              title="No lead activity yet"
              body="Leads submitted on agahani.in will plot daily here and push into Excel."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={leads.analytics.dailyTrend}
                  margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
                >
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(d: string) => d.slice(5)}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 12 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 12 }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="serviceable"
                    stackId="1"
                    name="Serviceable"
                    stroke="#2E6F40"
                    fill="#2E6F40"
                    fillOpacity={0.22}
                  />
                  <Area
                    type="monotone"
                    dataKey="waitlist"
                    stackId="1"
                    name="Waitlist"
                    stroke="#E0A21B"
                    fill="#E0A21B"
                    fillOpacity={0.28}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Popup Conversion Funnel & Product Demand">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">
                Popup Conversion Stages
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={leads.analytics.funnel}
                    layout="vertical"
                    margin={{ top: 4, right: 12, bottom: 0, left: 4 }}
                  >
                    <CartesianGrid horizontal={false} stroke="#EFEDE9" />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={104}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#3A3530', fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }}
                    />
                    <Bar dataKey="count" name="Users" fill="#1F2E5A" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">
                Top Requested Staples
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={leads.analytics.productDemand.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 4, right: 12, bottom: 0, left: 4 }}
                  >
                    <CartesianGrid horizontal={false} stroke="#EFEDE9" />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="slug"
                      width={96}
                      tickFormatter={(s: string) => humanize(s)}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#3A3530', fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }}
                    />
                    <Bar
                      dataKey="households"
                      name="Households"
                      fill="#D98A1B"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </Panel>
      </div>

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
            <EmptyState
              title="No procurement lots logged yet"
              body="Lots recorded from farmers and FPOs will chart here and populate Sheet 7 in Excel."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={procurement.monthlyTrend}
                  margin={{ top: 8, right: 8, bottom: 0, left: -8 }}
                >
                  <CartesianGrid vertical={false} stroke="#EFEDE9" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 12 }}
                  />
                  <YAxis
                    yAxisId="left"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 12 }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7A716A', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 13 }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="weightQtl"
                    name="Net Weight (Qtl)"
                    fill="#1F2E5A"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="grossInr"
                    name="Gross Payout (INR)"
                    stroke="#E0A21B"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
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
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">
                Loyalty Distribution
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={farmers.loyaltySegments}
                    margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
                  >
                    <CartesianGrid vertical={false} stroke="#EFEDE9" />
                    <XAxis
                      dataKey="segment"
                      tickFormatter={(s: string) => humanize(s)}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }}
                    />
                    <Bar dataKey="count" name="Farmers" radius={[4, 4, 0, 0]}>
                      {farmers.loyaltySegments.map((entry) => (
                        <Cell
                          key={entry.segment}
                          fill={LOYALTY_COLORS[entry.segment] ?? '#1F2E5A'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-500">
                Requests Opened vs Resolved
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overview.requestTrend}
                    margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
                  >
                    <CartesianGrid vertical={false} stroke="#EFEDE9" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(m: string) => m.slice(5)}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#7A716A', fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, borderColor: '#E2DED8', fontSize: 12 }}
                    />
                    <Bar dataKey="opened" name="Opened" fill="#E0A21B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#2E6F40" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
