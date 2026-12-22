'use client';

import Link from 'next/link';
import { useSuspenseQuery } from '@tanstack/react-query';
import { formatNumber, humanize } from '@agahani/shared';
import { Panel, StatBand } from '@/shared/components/ui/misc';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PanelSkeleton, StatBandSkeleton, TableSkeleton } from '@/shared/components/ui/skeletons';
import { insightQueries } from '@/features/insights/api/insights.queries';

export function LoyaltySegmentsTab() {
  return (
    <QueryBoundary variant="panel" fallback={<LoyaltySegmentsSkeleton />}>
      <LoyaltySegmentsContent />
    </QueryBoundary>
  );
}

function LoyaltySegmentsContent() {
  const { data: segments } = useSuspenseQuery(insightQueries.segments());

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-neel-200 bg-neel-50/70 p-4 text-sm text-neel-950">
        <p className="font-semibold">Weekly retention summary</p>
        <p className="mt-1 text-ink-800">{segments.weeklySummary}</p>
        <p className="mt-1 text-xs text-ink-500">
          Scores never read gender, social category, or religion; benefits &amp; premiums are always
          decided by people.
        </p>
      </div>

      <StatBand
        className="xl:grid-cols-6"
        items={segments.bySegment.map((s) => ({
          label: humanize(s.segment),
          value: formatNumber(s.count),
          tone: s.segment === 'AT_RISK' && s.count > 0 ? 'danger' : 'default',
        }))}
      />

      <Panel title="Segments by district">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-xs text-ink-600">
                <th className="py-2">District</th>
                <th className="py-2 text-right">Champions</th>
                <th className="py-2 text-right">Rising</th>
                <th className="py-2 text-right">At risk</th>
                <th className="py-2 text-right">Occasional</th>
                <th className="py-2 text-right">New</th>
                <th className="py-2 text-right">Dormant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 tabular-nums">
              {segments.byDistrict.map((d) => (
                <tr key={d.district}>
                  <td className="py-2 font-medium text-ink-900">
                    <Link
                      href={`/farmers?search=${encodeURIComponent(d.district)}`}
                      className="hover:text-neel-700 hover:underline"
                    >
                      {d.district}
                    </Link>
                  </td>
                  <td className="py-2 text-right font-medium text-dhaan-700">{d.champion}</td>
                  <td className="py-2 text-right">{d.rising}</td>
                  <td className="py-2 text-right font-medium text-sindoor-700">{d.atRisk}</td>
                  <td className="py-2 text-right">{d.occasional}</td>
                  <td className="py-2 text-right">{d.newCount}</td>
                  <td className="py-2 text-right text-ink-500">{d.dormant}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function LoyaltySegmentsSkeleton() {
  return (
    <div className="space-y-6">
      <PanelSkeleton lines={2} />
      <StatBandSkeleton count={6} />
      <TableSkeleton />
    </div>
  );
}
