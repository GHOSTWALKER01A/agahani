'use client';

import { useMemo, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import {
  INDIAN_STATES,
  formatInrCompact,
  formatNumber,
  humanize,
  type StateCode,
} from '@agahani/shared';
import { IndiaMap, type MapPoint } from '@/shared/components/map/india-map';
import { StatusBadge } from '@/shared/components/ui/badge';
import { DetailList, Panel } from '@/shared/components/ui/misc';
import { Segmented } from '@/shared/components/ui/segmented';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { dashboardQueries } from '@/features/overview/api/dashboard.queries';

type Metric = 'farmers' | 'fpos' | 'openRequests' | 'assistanceInr';
const METRICS: { value: Metric; label: string }[] = [
  { value: 'farmers', label: 'Farmers' },
  { value: 'fpos', label: 'FPOs' },
  { value: 'openRequests', label: 'Open requests' },
  { value: 'assistanceInr', label: 'Assistance' },
];

export function NationalMapTab() {
  return (
    <QueryBoundary variant="panel" fallback={<NationalMapSkeleton />}>
      <NationalMapContent />
    </QueryBoundary>
  );
}

function NationalMapContent() {
  const { data: overview } = useSuspenseQuery(dashboardQueries.overview());
  const [metric, setMetric] = useState<Metric>('farmers');
  const [selectedState, setSelectedState] = useState<StateCode | null>(null);

  const mapValues = useMemo(
    () =>
      Object.fromEntries(overview.states.map((s) => [s.stateCode, s[metric]])) as Partial<
        Record<StateCode, number>
      >,
    [overview, metric],
  );
  const mapPoints = useMemo<MapPoint[]>(
    () => [
      ...overview.map.stores.map((s) => ({
        id: s.id,
        kind: 'store' as const,
        name: s.name,
        sub: `${humanize(s.type)}, ${s.city}`,
        status: s.status,
        live: s.status === 'OPERATIONAL',
        latitude: s.latitude,
        longitude: s.longitude,
      })),
      ...overview.map.fpos.map((f) => ({
        id: f.id,
        kind: 'fpo' as const,
        name: f.name,
        sub: `${f.district}, ${formatNumber(f.totalMembers)} members`,
        status: f.partnershipStatus,
        live: f.partnershipStatus === 'ACTIVE' || f.partnershipStatus === 'MOU_SIGNED',
        latitude: f.latitude,
        longitude: f.longitude,
      })),
    ],
    [overview],
  );
  const fmtMap = (n: number) =>
    metric === 'assistanceInr' ? formatInrCompact(n) : formatNumber(n);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-ink-900">Stores and FPOs across India</h2>
          <Segmented
            label="Shade states by"
            value={metric}
            onChange={setMetric}
            options={METRICS}
            size="sm"
          />
        </div>
        <IndiaMap
          values={mapValues}
          metricLabel={METRICS.find((m) => m.value === metric)!.label}
          formatValue={fmtMap}
          points={mapPoints}
          selected={selectedState}
          onSelect={setSelectedState}
        />
      </div>
      <Panel
        title={
          selectedState
            ? (INDIAN_STATES.find((s) => s.code === selectedState)?.name ?? selectedState)
            : 'States ranking'
        }
      >
        {selectedState ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setSelectedState(null)}
              className="text-xs text-neel-700 hover:underline"
            >
              ← All states
            </button>
            {(() => {
              const row = overview.states.find((s) => s.stateCode === selectedState);
              return (
                <DetailList
                  items={[
                    { label: 'Farmers', value: formatNumber(row?.farmers ?? 0) },
                    { label: 'FPOs', value: formatNumber(row?.fpos ?? 0) },
                    { label: 'Stores', value: formatNumber(row?.stores ?? 0) },
                    { label: 'Open requests', value: formatNumber(row?.openRequests ?? 0) },
                    { label: 'Assistance', value: formatInrCompact(row?.assistanceInr ?? 0) },
                  ]}
                />
              );
            })()}
            <div className="space-y-1 text-xs">
              {overview.map.stores
                .filter((s) => s.stateCode === selectedState)
                .map((s) => (
                  <div key={s.id} className="flex justify-between">
                    <span>{s.name}</span>
                    <StatusBadge value={s.status} />
                  </div>
                ))}
            </div>
          </div>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {[...overview.states]
              .filter((s) => s[metric] > 0)
              .sort((a, b) => b[metric] - a[metric])
              .map((s) => (
                <li key={s.stateCode}>
                  <button
                    type="button"
                    onClick={() => setSelectedState(s.stateCode)}
                    className="flex w-full justify-between rounded px-2 py-1 hover:bg-haldi-50"
                  >
                    <span>
                      {INDIAN_STATES.find((x) => x.code === s.stateCode)?.name ?? s.stateCode}
                    </span>
                    <span className="tabular-nums text-ink-600">{fmtMap(s[metric])}</span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function NationalMapSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <PanelSkeleton lines={10} />
      <PanelSkeleton lines={8} />
    </div>
  );
}
