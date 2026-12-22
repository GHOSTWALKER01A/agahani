'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  LocateFixed,
  Map as MapIcon,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  formatNumber,
  humanize,
  type FarmerInsightsResult,
  type FarmParcelItem,
} from '@agahani/shared';
import { Panel } from '@/shared/components/ui/misc';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { ConfirmDialog, PromptDialog } from '@/shared/components/ui/confirm-dialog';
import { ParcelEditorSheet } from './parcel-editor-sheet';
import { api, describeError } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { formatDate } from '@/core/utils/format';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { writes } from '@/core/api/invalidation';
import { farmerKeys, insightKeys } from '@/core/api/query-keys';

export function FarmerInsightsCard({ farmerId }: { farmerId: string }) {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery(farmerQueries.insights(farmerId));
  // The recompute response is the fresh result, so store it directly instead of invalidating and
  // then refetching the same insights a second (and third) time.
  const recompute = useApiMutation(
    () => api.get<FarmerInsightsResult>(`/farmers/${farmerId}/insights?recompute=true`),
    {
      // Lists show the score; insights aggregate it. Not farmerKeys.all: that would refetch the
      // insights this response already contains.
      invalidate: [farmerKeys.lists(), insightKeys.all],
      success: 'Farmer score & estimates refreshed',
      onSuccess: (res) => qc.setQueryData(farmerKeys.insights(farmerId), res),
    },
  );

  return (
    <Panel
      title="Loyalty score, support priority & crop outlook"
      action={
        <Button
          size="sm"
          variant="ghost"
          loading={recompute.isPending}
          onClick={() => recompute.mutate(undefined)}
        >
          <RefreshCw className="size-3.5" aria-hidden /> Recompute
        </Button>
      }
    >
      {error && !data ? (
        <p role="alert" className="text-sm text-sindoor-700">
          Scores could not be loaded. {describeError(error)}
        </p>
      ) : isLoading || !data ? (
        <p className="text-sm text-ink-500">Computing transparent rules...</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={
                data.segment === 'CHAMPION'
                  ? 'success'
                  : data.segment === 'AT_RISK'
                    ? 'danger'
                    : 'accent'
              }
            >
              Segment: {humanize(data.segment)} ({data.loyaltyScore}/100)
            </Badge>
            <Badge tone={data.supportNeed === 'HIGH' ? 'warning' : 'neutral'}>
              Support priority: {data.supportNeed}
            </Badge>
            {data.lowConfidence && <Badge tone="neutral">Low confidence (early history)</Badge>}
            <Badge tone={data.aiDrafted ? 'accent' : 'neutral'}>
              <Sparkles className="mr-1 inline size-3" aria-hidden />
              {data.aiDrafted ? 'AI-drafted note' : 'Rule summary'}
            </Badge>
          </div>

          <div className="rounded-lg border border-ink-200 bg-ink-50/70 p-3 text-sm">
            <p className="text-ink-900">{data.explanation}</p>
            <p className="mt-1.5 text-xs font-medium text-neel-800">
              Suggested officer next step: {data.nextStep}
            </p>
            {data.supportReasons.length > 0 && (
              <p className="mt-1 text-xs text-ink-500">
                Support signals: {data.supportReasons.join(', ')}
              </p>
            )}
          </div>

          {/* 6 Score Parts */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {data.parts.map((p) => (
              <div key={p.key} className="rounded border border-ink-200 px-3 py-2 text-xs">
                <div className="flex justify-between font-medium text-ink-800">
                  <span>
                    {p.label} ({p.effectiveWeight}% eff.)
                  </span>
                  <span className="tabular-nums">
                    {p.score !== null ? `${p.score}/100` : 'No data'}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-neel-700"
                    style={{ width: `${p.score ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Crop production estimates */}
          {data.estimates.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Expected marketable surplus range
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.estimates.map((e, i) => (
                  <div
                    key={`${e.cropName}-${i}`}
                    className="rounded border border-ink-200 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>
                        {e.cropName} ({humanize(e.season)})
                      </span>
                      <span className="tabular-nums text-dhaan-800">
                        {e.lowQuintal}–{e.highQuintal} qtl
                      </span>
                    </div>
                    <p className="mt-0.5 text-ink-500">
                      {e.areaAcres} ac ({e.areaSource.toLowerCase()}) ·{' '}
                      {e.yieldSource === 'FARMER_HISTORY' ? 'farmer yield' : 'district avg'}
                    </p>
                    {e.sanityFlags.map((fl) => (
                      <p key={fl} className="mt-1 flex items-center gap-1 text-amber-700">
                        <AlertTriangle className="size-3" aria-hidden /> {fl}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function FarmerLocationsAndParcels({
  farmerId,
  farmerName,
  district,
  declaredLandAcres,
  baseLat,
  baseLng,
  cropNames,
  writer,
}: {
  farmerId: string;
  farmerName: string;
  district: string;
  declaredLandAcres: number;
  baseLat?: number | null;
  baseLng?: number | null;
  cropNames: string[];
  writer: boolean;
}) {
  const {
    data: locations,
    isLoading: locationsLoading,
    error: locationsError,
  } = useQuery(farmerQueries.locations(farmerId));
  const {
    data: parcels,
    isLoading: parcelsLoading,
    error: parcelsError,
  } = useQuery(farmerQueries.parcels(farmerId));
  const [mapSheetOpen, setMapSheetOpen] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [pendingLowAccCapture, setPendingLowAccCapture] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  } | null>(null);
  const [pendingDeleteParcel, setPendingDeleteParcel] = useState<FarmParcelItem | null>(null);

  const capture = useApiMutation(
    (payload: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      lowAccuracyReason?: string;
    }) =>
      api.post(`/farmers/${farmerId}/locations`, {
        ...payload,
        type: 'FARM',
        source: 'OFFICER_GPS',
      }),
    {
      invalidate: writes.farmerLand(farmerId),
      success: 'Verified GPS location saved',
      onSuccess: () => setPendingLowAccCapture(null),
    },
  );

  const askLink = useApiMutation(
    () =>
      api.post<{ sharePath: string }>(`/farmers/${farmerId}/location-requests`, {
        type: 'FARM',
        channel: 'WHATSAPP',
      }),
    {
      success: '72-hour share-location link generated',
      onSuccess: (res) => setShareLink(`${window.location.origin}${res.sharePath}`),
    },
  );

  const deleteParcel = useApiMutation(
    (parcelId: string) => api.delete(`/farmers/${farmerId}/parcels/${parcelId}`),
    {
      invalidate: writes.farmerLand(farmerId),
      success: 'Parcel deleted',
      onSuccess: () => setPendingDeleteParcel(null),
    },
  );

  function captureHere() {
    if (!navigator.geolocation) {
      toast.error('This browser cannot read GPS. Ask the farmer to share their location instead.');
      return;
    }
    setCapturing(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCapturing(false);
        const acc = Math.round(pos.coords.accuracy);
        const coords = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: acc,
        };
        if (acc > 50) {
          setPendingLowAccCapture(coords);
          return;
        }
        capture.mutate(coords);
      },
      (err) => {
        setCapturing(false);
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access for this site and try again.'
            : 'Could not get a GPS fix. Move to an open area and try again.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const totalMapped = (parcels ?? []).reduce((s, p) => s + p.areaAcres, 0);
  const areaDiffAlert =
    totalMapped > 0 &&
    declaredLandAcres > 0 &&
    Math.abs(totalMapped - declaredLandAcres) / declaredLandAcres > 0.2;

  return (
    <>
      <Panel
        title={`Mapped land parcels (${parcels?.length ?? 0})`}
        action={
          writer && (
            <Button size="sm" variant="secondary" onClick={() => setMapSheetOpen(true)}>
              <MapIcon className="size-3.5" aria-hidden /> Map land
            </Button>
          )
        }
      >
        <p className="mb-3 text-xs text-ink-500">
          Agahani working map, not a legal land record. Declared:{' '}
          <strong>{formatNumber(declaredLandAcres)} ac</strong> · Mapped:{' '}
          <strong>{formatNumber(Math.round(totalMapped * 100) / 100)} ac</strong>.
        </p>

        {areaDiffAlert && (
          <div className="mb-3 flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            Mapped parcel total ({totalMapped.toFixed(2)} ac) differs from declared holding (
            {declaredLandAcres} ac) by &gt;20%. Verify on next visit.
          </div>
        )}

        {parcelsError && !parcels ? (
          <p role="alert" className="text-sm text-sindoor-700">
            Mapped parcels could not be loaded. {describeError(parcelsError)}
          </p>
        ) : parcelsLoading ? (
          <p className="text-sm text-ink-500">Loading mapped parcels…</p>
        ) : parcels?.length ? (
          <ul className="divide-y divide-ink-100 text-sm">
            {parcels.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-ink-900">
                    {p.name}{' '}
                    {p.khasraNo ? (
                      <span className="text-xs text-ink-500">· Khasra {p.khasraNo}</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-ink-500">
                    {formatNumber(p.areaAcres)} ac ({formatNumber(p.localUnits)} {p.localUnitName})
                    · {humanize(p.tenure)} · {humanize(p.method)}
                  </p>
                  {p.overlapsFlag && (
                    <p className="text-xs text-sindoor-700">
                      Overlap alert: {p.overlapPct}% overlaps another farmer parcel
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{p.vertices.length} pts</Badge>
                  {writer && (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteParcel(p)}
                      className="text-ink-400 hover:text-sindoor-700"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">
            No boundaries mapped yet. Tap Map land to walk, draw or import KML/GeoJSON.
          </p>
        )}
      </Panel>

      <Panel
        title="Consent-based GPS locations"
        action={
          writer && (
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                loading={capturing || capture.isPending}
                onClick={captureHere}
              >
                <LocateFixed className="size-3.5" aria-hidden /> Capture location here
              </Button>
              <Button
                size="sm"
                variant="ghost"
                loading={askLink.isPending}
                onClick={() => askLink.mutate(undefined)}
              >
                <Send className="size-3.5" aria-hidden /> Ask farmer
              </Button>
            </div>
          )
        }
      >
        {shareLink && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded border border-dhaan-300 bg-dhaan-50 px-3 py-2 text-xs text-dhaan-900">
            <span className="truncate font-mono">{shareLink}</span>
            <button
              type="button"
              onClick={() => {
                if (!navigator.clipboard) {
                  toast.error('Copying is blocked here. Select the link and copy it manually.');
                  return;
                }
                navigator.clipboard.writeText(shareLink).then(
                  () => toast.success('Link copied'),
                  () => toast.error('Could not copy. Select the link and copy it manually.'),
                );
              }}
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              <Copy className="size-3" /> Copy 72h link
            </button>
          </div>
        )}
        {locationsError && !locations ? (
          <p role="alert" className="text-xs text-sindoor-700">
            Locations could not be loaded. {describeError(locationsError)}
          </p>
        ) : locationsLoading ? (
          <p className="text-xs text-ink-500">Loading locations…</p>
        ) : locations?.length ? (
          <ul className="divide-y divide-ink-100 text-xs">
            {locations.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-medium text-ink-900">{l.type}</span> · {l.latitude},{' '}
                  {l.longitude}
                  {l.accuracyMeters !== null ? ` (±${Math.round(l.accuracyMeters)}m)` : ''}
                  <span className="block text-ink-500">
                    {humanize(l.source)} · consent {formatDate(l.consentAt)}
                  </span>
                  {l.flaggedForReview && <span className="text-amber-700">{l.flagReason}</span>}
                </div>
                {l.verifiedAt && (
                  <Badge tone="success">
                    <CheckCircle2 className="mr-1 inline size-3" aria-hidden /> Verified
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-500">
            Only consented locations shared by the farmer or captured during a field visit are
            stored.
          </p>
        )}
      </Panel>

      <ParcelEditorSheet
        open={mapSheetOpen}
        onClose={() => setMapSheetOpen(false)}
        farmerId={farmerId}
        farmerName={farmerName}
        district={district}
        baseLat={baseLat}
        baseLng={baseLng}
        cropNames={cropNames}
      />

      <PromptDialog
        open={Boolean(pendingLowAccCapture)}
        onClose={() => setPendingLowAccCapture(null)}
        title="Low GPS accuracy confirmation"
        description={`GPS accuracy is ±${pendingLowAccCapture?.accuracyMeters ?? 0}m (>50m limit). Enter a field reason to save this reading anyway.`}
        label="Reason (required)"
        placeholder="e.g. Heavy canopy near bund; boundary walked visually"
        submitLabel="Save reading"
        loading={capture.isPending}
        onSubmit={(reason) => {
          if (!pendingLowAccCapture) return;
          capture.mutate({ ...pendingLowAccCapture, lowAccuracyReason: reason });
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteParcel)}
        onClose={() => setPendingDeleteParcel(null)}
        title="Delete mapped parcel"
        description={
          pendingDeleteParcel
            ? `Delete mapped parcel "${pendingDeleteParcel.name}" (${formatNumber(pendingDeleteParcel.areaAcres)} ac)?`
            : ''
        }
        confirmLabel="Delete parcel"
        tone="danger"
        loading={deleteParcel.isPending}
        onConfirm={() => {
          if (pendingDeleteParcel) deleteParcel.mutate(pendingDeleteParcel.id);
        }}
      />
    </>
  );
}
