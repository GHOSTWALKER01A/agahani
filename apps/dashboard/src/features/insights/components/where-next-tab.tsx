'use client';

import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Sparkles, TrendingUp } from 'lucide-react';
import { formatNumber, scoreWhereNextPlaces, type WhereNextMode } from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Textarea } from '@/shared/components/ui/input';
import { Panel } from '@/shared/components/ui/misc';
import { Segmented } from '@/shared/components/ui/segmented';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { cn } from '@/core/utils/cn';
import { insightQueries } from '@/features/insights/api/insights.queries';
import { writes } from '@/core/api/invalidation';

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

export function WhereNextTab({ writer }: { writer: boolean }) {
  return (
    <QueryBoundary variant="panel" fallback={<WhereNextSkeleton />}>
      <WhereNextContent writer={writer} />
    </QueryBoundary>
  );
}

function WhereNextContent({ writer }: { writer: boolean }) {
  // Mode and scenario are part of the query key: switching them in a transition keeps the current
  // ranking on screen (dimmed) until the new one has loaded, instead of falling back to the skeleton.
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<WhereNextMode>('SELL');
  const [scenarioId, setScenarioId] = useState('');
  // The controls show the choice at once; the ranking below stays (dimmed) until its data loads.
  const [shownMode, setShownMode] = useOptimistic(mode);
  const [shownScenarioId, setShownScenarioId] = useOptimistic(scenarioId);
  const [sliderWeights, setSliderWeights] = useState<Record<string, number> | null>(null);
  const [scenarioName, setScenarioName] = useState('');
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState<{
    answer: string;
    citedIndicators: string[];
    aiDrafted: boolean;
  } | null>(null);

  const { data: whereNext } = useSuspenseQuery(insightQueries.whereNext(mode, scenarioId));

  // Read the fields once so the memo dependencies are exactly what the callbacks use (the React
  // Compiler can then preserve these memos instead of skipping the component).
  const serverWeights = whereNext.weights;
  const places = whereNext.places;
  const activeWeights = useMemo(
    () => sliderWeights ?? serverWeights,
    [sliderWeights, serverWeights],
  );

  const rankedPlaces = useMemo(
    () => (places.length ? scoreWhereNextPlaces(places, activeWeights) : []),
    [places, activeWeights],
  );

  const askAi = useApiMutation(
    () =>
      api.post<{ answer: string; citedIndicators: string[]; aiDrafted: boolean }>('/insights/ask', {
        question: question.trim(),
        mode,
        ...(scenarioId && { scenarioId }),
      }),
    { onSuccess: (res) => setAiReply(res) },
  );

  const saveScenario = useApiMutation(
    () =>
      api.post('/insights/scenarios', { name: scenarioName.trim(), mode, weights: activeWeights }),
    {
      invalidate: writes.whereNext(mode),
      success: 'Scenario weights saved',
      onSuccess: () => setScenarioName(''),
    },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Expansion mode"
          value={shownMode}
          onChange={(m) =>
            startTransition(() => {
              setShownMode(m);
              setShownScenarioId('');
              setMode(m);
              setScenarioId('');
              setSliderWeights(null);
              setAiReply(null);
            })
          }
          options={[
            { value: 'SELL', label: 'Sell: next pincodes & cities' },
            { value: 'SOURCE', label: 'Source: next blocks & districts' },
          ]}
        />
        {whereNext.scenarios.length ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-500">Saved scenarios:</span>
            {whereNext.scenarios.map((sc) => (
              <Button
                key={sc.id}
                size="sm"
                variant={shownScenarioId === sc.id ? 'primary' : 'secondary'}
                onClick={() =>
                  startTransition(() => {
                    setShownScenarioId(sc.id);
                    setScenarioId(sc.id);
                    setSliderWeights(sc.weights);
                  })
                }
              >
                {sc.name}
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="rounded-lg border border-haldi-300 bg-haldi-50 px-3.5 py-2 text-xs text-neel-900">
        <strong>Area-only economics &amp; transparency:</strong> Economic indicators measure
        pincode/block averages (never individuals) and show exact data year &amp; source. Missing
        metrics lower confidence instead of counting as zero.
      </div>

      <div
        className={cn(
          'grid gap-5 transition-opacity xl:grid-cols-[340px_minmax(0,1fr)]',
          isPending && 'opacity-60',
        )}
        aria-busy={isPending || undefined}
      >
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
                    onChange={(e) =>
                      setSliderWeights((prev) => ({
                        ...(prev ?? activeWeights),
                        [k]: Number(e.target.value),
                      }))
                    }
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
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={scenarioName.trim().length < 2}
                    loading={saveScenario.isPending}
                    onClick={() => saveScenario.mutate(undefined)}
                  >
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
              <Button
                size="sm"
                type="submit"
                loading={askAi.isPending}
                disabled={question.trim().length < 4}
              >
                <Sparkles className="size-3.5" aria-hidden /> Ask AI (cites indicators)
              </Button>
            </form>

            {aiReply && (
              <div className="mt-3 rounded-lg border border-neel-200 bg-neel-50/70 p-3 text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <Badge tone={aiReply.aiDrafted ? 'accent' : 'neutral'}>
                    {aiReply.aiDrafted ? 'AI-drafted advice' : 'Rule summary'}
                  </Badge>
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

              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {p.breakdown.map((b) => {
                  const meta = p.indicators[b.key];
                  return (
                    <div
                      key={b.key}
                      className="rounded border border-ink-100 bg-ink-50/50 px-2.5 py-2 text-xs"
                    >
                      <div className="flex justify-between font-medium text-ink-800">
                        <span>{INDICATOR_LABELS[b.key] ?? b.key}</span>
                        <span className="tabular-nums">
                          {b.missing ? 'Missing' : `${b.scaledScore}/100`}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-200">
                        <div
                          className="h-full rounded-full bg-neel-700"
                          style={{ width: `${b.scaledScore}%` }}
                        />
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
  );
}

function WhereNextSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
      <PanelSkeleton lines={8} />
      <div className="space-y-3">
        <PanelSkeleton lines={3} />
        <PanelSkeleton lines={3} />
        <PanelSkeleton lines={3} />
      </div>
    </div>
  );
}
