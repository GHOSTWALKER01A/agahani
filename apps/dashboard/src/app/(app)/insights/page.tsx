'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { Sparkles, TrendingUp, Upload } from 'lucide-react';
import {
  INDIAN_STATES,
  formatInrCompact,
  formatNumber,
  humanize,
  scoreWhereNextPlaces,
  type DashboardOverview,
  type SegmentSummaryResponse,
  type StateCode,
  type WhereNextMode,
  type WhereNextResponse,
} from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { IndiaMap, type MapPoint } from '@/components/map/india-map';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { DetailList, Panel, StatBand } from '@/components/ui/misc';
import { api, qs } from '@/lib/api';
import { canWrite, isAdmin, useApi, useApiMutation, useSession } from '@/lib/queries';

type Metric = 'farmers' | 'fpos' | 'openRequests' | 'assistanceInr';
const METRICS: { value: Metric; label: string }[] = [
  { value: 'farmers', label: 'Farmers' },
  { value: 'fpos', label: 'FPOs' },
  { value: 'openRequests', label: 'Open requests' },
  { value: 'assistanceInr', label: 'Assistance' },
];

const INDICATOR_LABELS: Record<string, string> = {
  agahaniDemand: 'Agahani demand',
  householdsDensity: 'Household density',
  economicLevel: 'Economic level (area)',
  modernGrocery: 'Modern grocery presence',
  deliveryCost: 'Delivery cost proximity',
  quickCommerce: 'Q-commerce gap',
  cropProduction: 'Target crop production',
  matchingFpos: 'Matching FPOs',
  priceRoom: 'Price room (spread)',
  distanceToMill: 'Mill & hub proximity',
  existingNetwork: 'Existing network nearby',
  giRegionMatch: 'GI region match',
};

function InsightsScreen() {
  const { data: user } = useSession();
  const writer = canWrite(user);
  const admin = isAdmin(user);

  const [tab, setTab] = useState<'where-next' | 'segments' | 'national'>('where-next');
  const [mode, setMode] = useState<WhereNextMode>('SELL');
  const [scenarioId, setScenarioId] = useState('');
  const [sliderWeights, setSliderWeights] = useState<Record<string, number> | null>(null);
  const [scenarioName, setScenarioName] = useState('');

  // Ask AI state
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState<{ answer: string; citedIndicators: string[]; aiDrafted: boolean } | null>(null);

  // Import CSV modal
  const [importOpen, setImportOpen] = useState(false);
  const [areaType, setAreaType] = useState<'PINCODE' | 'BLOCK' | 'DISTRICT'>('PINCODE');
  const [csvText, setCsvText] = useState('areaCode,areaName,district,stateCode,indicator,value,unit,source,year\n831001,Bistupur (831001),East Singhbhum,JH,agahaniDemand,41,leads,Agahani Leads,2026');

  // National overview map state (moved from Home per Spec Section 3)
  const { data: overview } = useApi<DashboardOverview>(['overview'], '/dashboard/overview');
  const [metric, setMetric] = useState<Metric>('farmers');
  const [selectedState, setSelectedState] = useState<StateCode | null>(null);

  const { data: segments } = useApi<SegmentSummaryResponse>(['insights-segments'], '/insights/segments');
  const { data: whereNext } = useApi<WhereNextResponse>(
    ['where-next', mode, scenarioId],
    `/insights/where-next${qs({ mode, scenarioId })}`,
  );

  const activeWeights = useMemo(() => {
    if (sliderWeights) return sliderWeights;
    return whereNext?.weights ?? {};
  }, [sliderWeights, whereNext?.weights]);

  // Live instant re-ranking in the browser whenever user drags a weight slider!
  const rankedPlaces = useMemo(() => {
    if (!whereNext?.places.length) return [];
    return scoreWhereNextPlaces(whereNext.places, activeWeights);
  }, [whereNext?.places, activeWeights]);

  const askAi = useApiMutation(
    () => api.post<{ answer: string; citedIndicators: string[]; aiDrafted: boolean }>('/insights/ask', { question: question.trim(), mode, ...(scenarioId && { scenarioId }) }),
    { onSuccess: (res) => setAiReply(res) },
  );

  const saveScenario = useApiMutation(
    () => api.post('/insights/scenarios', { name: scenarioName.trim(), mode, weights: activeWeights }),
    {
      invalidate: [['where-next', mode, scenarioId]],
      success: 'Scenario weights saved',
      onSuccess: () => setScenarioName(''),
    },
  );

  const importIndicators = useApiMutation(
    () => api.post<{ saved: number }>('/area-indicators/import', { areaType, csvText }),
    {
      invalidate: [['where-next']],
      success: (r) => `Imported ${r.saved} indicator rows`,
      onSuccess: () => setImportOpen(false),
    },
  );

  const mapValues = useMemo(
    () => Object.fromEntries((overview?.states ?? []).map((s) => [s.stateCode, s[metric]])) as Partial<Record<StateCode, number>>,
    [overview, metric],
  );
  const mapPoints = useMemo<MapPoint[]>(
    () => [
      ...(overview?.map.stores ?? []).map((s) => ({ id: s.id, kind: 'store' as const, name: s.name, sub: `${humanize(s.type)}, ${s.city}`, status: s.status, live: s.status === 'OPERATIONAL', latitude: s.latitude, longitude: s.longitude })),
      ...(overview?.map.fpos ?? []).map((f) => ({ id: f.id, kind: 'fpo' as const, name: f.name, sub: `${f.district}, ${formatNumber(f.totalMembers)} members`, status: f.partnershipStatus, live: f.partnershipStatus === 'ACTIVE' || f.partnershipStatus === 'MOU_SIGNED', latitude: f.latitude, longitude: f.longitude })),
    ],
    [overview],
  );
  const fmtMap = (n: number) => (metric === 'assistanceInr' ? formatInrCompact(n) : formatNumber(n));

  return (
    <>
      <PageHeader
        title="Insights & expansion"
        description="Where to sell and source next, transparent farmer loyalty segments, and India network overview."
        actions={
          admin && (
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" aria-hidden /> Import indicator CSV
            </Button>
          )
        }
      />

      <div className="mb-5">
        <Segmented
          label="Insights view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'where-next', label: 'Where next (Sell & Source)' },
            { value: 'segments', label: 'Loyalty segments' },
            { value: 'national', label: 'National state map' },
          ]}
        />
      </div>

      {tab === 'where-next' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Expansion mode"
              value={mode}
              onChange={(m) => {
                setMode(m);
                setScenarioId('');
                setSliderWeights(null);
                setAiReply(null);
              }}
              options={[
                { value: 'SELL', label: 'Sell: next pincodes & cities' },
                { value: 'SOURCE', label: 'Source: next blocks & districts' },
              ]}
            />
            {whereNext?.scenarios.length ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-ink-500">Saved scenarios:</span>
                {whereNext.scenarios.map((sc) => (
                  <Button
                    key={sc.id}
                    size="sm"
                    variant={scenarioId === sc.id ? 'primary' : 'secondary'}
                    onClick={() => {
                      setScenarioId(sc.id);
                      setSliderWeights(sc.weights);
                    }}
                  >
                    {sc.name}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-lg border border-haldi-300 bg-haldi-50 px-3.5 py-2 text-xs text-neel-900">
            <strong>Area-only economics & transparency:</strong> Economic indicators measure pincode/block averages (never individuals) and show exact data year & source. Missing metrics lower confidence instead of counting as zero.
          </div>

          <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
            {/* Weight Sliders & Ask AI */}
            <div className="space-y-5">
              <Panel title="Adjust indicator weights">
                <div className="space-y-3">
                  {Object.entries(activeWeights).map(([k, val]) => (
                    <label key={k} className="block text-xs">
                      <span className="flex justify-between font-medium text-ink-800">
                        <span>{INDICATOR_LABELS[k] ?? k}</span>
                        <span className="tabular-nums">{val}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        value={val}
                        onChange={(e) => setSliderWeights((prev) => ({ ...(prev ?? activeWeights), [k]: Number(e.target.value) }))}
                        className="mt-1 w-full accent-neel-800"
                      />
                    </label>
                  ))}
                  {writer && (
                    <div className="flex gap-2 border-t border-ink-100 pt-3">
                      <Input
                        value={scenarioName}
                        onChange={(e) => setScenarioName(e.target.value)}
                        placeholder="Scenario name..."
                        className="h-8 text-xs"
                      />
                      <Button size="sm" variant="secondary" disabled={!scenarioName.trim()} loading={saveScenario.isPending} onClick={() => saveScenario.mutate(undefined)}>
                        Save
                      </Button>
                    </div>
                  )}
                </div>
              </Panel>

              <Panel title="Ask AI about Where next">
                <form
                  className="space-y-2.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (question.trim().length >= 4) askAi.mutate(undefined);
                  }}
                >
                  <Textarea
                    rows={2}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={
                      mode === 'SELL'
                        ? 'Compare Kadma and Telco for our next delivery zone'
                        : 'Which two blocks should we add for chana before rabi?'
                    }
                    className="text-xs"
                  />
                  <Button size="sm" type="submit" loading={askAi.isPending} disabled={question.trim().length < 4}>
                    <Sparkles className="size-3.5" aria-hidden /> Ask AI (cites indicators)
                  </Button>
                </form>

                {aiReply && (
                  <div className="mt-3 rounded-lg border border-neel-200 bg-neel-50/70 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <Badge tone={aiReply.aiDrafted ? 'accent' : 'neutral'}>{aiReply.aiDrafted ? 'AI-drafted advice' : 'Rule summary'}</Badge>
                    </div>
                    <p className="text-ink-900">{aiReply.answer}</p>
                    {aiReply.citedIndicators.length > 0 && (
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-ink-600">
                        {aiReply.citedIndicators.slice(0, 4).map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </Panel>
            </div>

            {/* Ranked Places with Breakdown Bars & Provenance */}
            <div className="space-y-3">
              {rankedPlaces.map((p, idx) => (
                <div key={p.areaCode} className="rounded-xl border border-ink-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-lg text-neel-900">
                        #{idx + 1} · {p.areaName}
                      </p>
                      <p className="text-xs text-ink-500">
                        {p.district ? `${p.district}, ` : ''}
                        {p.stateCode} · Data confidence: <strong>{p.confidencePct}%</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={idx === 0 ? 'success' : 'accent'}>
                        <TrendingUp className="mr-1 inline size-3" aria-hidden />
                        Score {p.totalScore}/100
                      </Badge>
                    </div>
                  </div>

                  {/* Indicator contributions + provenance year */}
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {p.breakdown.map((b) => {
                      const meta = p.indicators[b.key];
                      return (
                        <div key={b.key} className="rounded border border-ink-100 bg-ink-50/50 px-2.5 py-2 text-xs">
                          <div className="flex justify-between font-medium text-ink-800">
                            <span>{INDICATOR_LABELS[b.key] ?? b.key}</span>
                            <span className="tabular-nums">{b.missing ? 'Missing' : `${b.scaledScore}/100`}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-200">
                            <div className="h-full rounded-full bg-neel-700" style={{ width: `${b.scaledScore}%` }} />
                          </div>
                          {meta && (
                            <p className="mt-1 truncate text-[11px] text-ink-500">
                              {formatNumber(meta.value)} {meta.unit} · {meta.source} ({meta.year})
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'segments' && segments && (
        <div className="space-y-6">
          <div className="rounded-lg border border-neel-200 bg-neel-50/70 p-4 text-sm text-neel-950">
            <p className="font-semibold">Weekly retention summary</p>
            <p className="mt-1 text-ink-800">{segments.weeklySummary}</p>
            <p className="mt-1 text-xs text-ink-500">
              Scores never read gender, social category, or religion; benefits & premiums are always decided by people.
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
                        <Link href={`/farmers?search=${encodeURIComponent(d.district)}`} className="hover:text-neel-700 hover:underline">
                          {d.district}
                        </Link>
                      </td>
                      <td className="py-2 text-right text-dhaan-700 font-medium">{d.champion}</td>
                      <td className="py-2 text-right">{d.rising}</td>
                      <td className="py-2 text-right text-sindoor-700 font-medium">{d.atRisk}</td>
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
      )}

      {tab === 'national' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-ink-900">Stores and FPOs across India</h2>
              <Segmented label="Shade states by" value={metric} onChange={setMetric} options={METRICS} size="sm" />
            </div>
            <IndiaMap values={mapValues} metricLabel={METRICS.find((m) => m.value === metric)!.label} formatValue={fmtMap} points={mapPoints} selected={selectedState} onSelect={setSelectedState} />
          </div>
          <Panel title={selectedState ? INDIAN_STATES.find((s) => s.code === selectedState)?.name ?? selectedState : 'States ranking'}>
            {selectedState ? (
              <div className="space-y-3">
                <button type="button" onClick={() => setSelectedState(null)} className="text-xs text-neel-700 hover:underline">
                  ← All states
                </button>
                {(() => {
                  const row = overview?.states.find((s) => s.stateCode === selectedState);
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
                  {(overview?.map.stores ?? [])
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
                {[...(overview?.states ?? [])]
                  .filter((s) => s[metric] > 0)
                  .sort((a, b) => b[metric] - a[metric])
                  .map((s) => (
                    <li key={s.stateCode}>
                      <button type="button" onClick={() => setSelectedState(s.stateCode)} className="flex w-full justify-between rounded px-2 py-1 hover:bg-haldi-50">
                        <span>{INDIAN_STATES.find((x) => x.code === s.stateCode)?.name ?? s.stateCode}</span>
                        <span className="tabular-nums text-ink-600">{fmtMap(s[metric])}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      <Sheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        wide
        title="Import expansion area indicators (CSV)"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button loading={importIndicators.isPending} onClick={() => importIndicators.mutate(undefined)}>Import rows</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Area unit">
            <select
              value={areaType}
              onChange={(e) => setAreaType(e.target.value as 'PINCODE' | 'BLOCK' | 'DISTRICT')}
              className="h-10 w-full rounded-md border border-ink-300 px-3 text-sm"
            >
              <option value="PINCODE">PINCODE (Sell)</option>
              <option value="BLOCK">BLOCK (Source)</option>
              <option value="DISTRICT">DISTRICT (Source)</option>
            </select>
          </Field>
          <Field label="CSV content (headers: areaCode, areaName, district, stateCode, indicator, value, unit, source, year)">
            <Textarea rows={7} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="font-mono text-xs" />
          </Field>
        </div>
      </Sheet>
    </>
  );
}

export default function InsightsPage() {
  return (
    <Suspense>
      <InsightsScreen />
    </Suspense>
  );
}
