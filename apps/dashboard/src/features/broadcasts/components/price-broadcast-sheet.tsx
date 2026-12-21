'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, Send, Sparkles } from 'lucide-react';
import {
  BROADCAST_CHANNELS,
  LOYALTY_SEGMENTS,
  formatInr,
  formatNumber,
  humanize,
  type BroadcastChannel,
  type BroadcastItem,
  type BroadcastPreviewResult,
} from '@agahani/shared';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Input, Select } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { api, type ApiError } from '@/core/api/client';
import { isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { useDebouncedValue } from '@/core/hooks/use-debounced-value';
import { localDateInput } from '@/core/utils/format';
import { STATE_OPTIONS } from '@/core/utils/options';

interface PriceBroadcastSheetProps {
  open: boolean;
  onClose: () => void;
  initialDistrict?: string;
}

/**
 * The wizard is only mounted while open, so every opening starts from fresh state
 * (step 1, today's title, the caller's district, no notes left over from a previous session).
 */
export function PriceBroadcastSheet(props: PriceBroadcastSheetProps) {
  if (!props.open) return null;
  return <PriceBroadcastWizard {...props} />;
}

function PriceBroadcastWizard({ open, onClose, initialDistrict }: PriceBroadcastSheetProps) {
  const { data: user } = useSession();
  const admin = isAdmin(user);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [title, setTitle] = useState(() => `Mandi price update · ${localDateInput()}`);
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState(initialDistrict ?? '');
  const [segment, setSegment] = useState('');
  const [crop, setCrop] = useState('');
  const [channel, setChannel] = useState<BroadcastChannel>('WHATSAPP');
  const [includeAiContext, setIncludeAiContext] = useState(true);
  const [customOfferLine, setCustomOfferLine] = useState('');
  /** Only the notes the person edited; AI drafts come from the current preview. */
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [scheduledFor, setScheduledFor] = useState('');
  const [createdBroadcast, setCreatedBroadcast] = useState<BroadcastItem | null>(null);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);

  // Free-text filters are debounced; selects and toggles apply at once.
  const districtQ = useDebouncedValue(district.trim());
  const cropQ = useDebouncedValue(crop.trim());
  const offerQ = useDebouncedValue(customOfferLine.trim());
  const filters = {
    ...(stateCode && { stateCode }),
    ...(districtQ && { district: districtQ }),
    ...(segment && { segment }),
    ...(cropQ && { crop: cropQ }),
  };
  const previewBody = {
    filters,
    channel,
    includeAiContext,
    ...(offerQ && { customOfferLine: offerQ }),
  };
  // A read, so a query keyed on every input: it can never show the audience for old inputs,
  // and a slow earlier response can't overwrite a newer one.
  const previewQuery = useQuery<BroadcastPreviewResult, ApiError>({
    queryKey: ['broadcasts', 'preview', previewBody],
    queryFn: () => api.post<BroadcastPreviewResult>('/broadcasts/preview', previewBody),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const preview = previewQuery.data ?? null;
  const inputsSettled =
    districtQ === district.trim() && cropQ === crop.trim() && offerQ === customOfferLine.trim();
  const previewCurrent = !!preview && !previewQuery.isPlaceholderData && inputsSettled;

  const aiNoteFor = (regionKey: string, draft?: string | null) =>
    noteEdits[regionKey] ?? draft ?? '';
  // Only regions in the current audience, so notes for removed regions are never sent.
  const customAiNotes = Object.fromEntries(
    (preview?.regions ?? [])
      .map((r) => [r.regionKey, aiNoteFor(r.regionKey, r.aiContextDraft).trim()] as const)
      .filter(([, note]) => note),
  );

  const createDraft = useApiMutation(
    () =>
      api.post<BroadcastItem>('/broadcasts', {
        title: title.trim(),
        filters,
        channel,
        includeAiContext,
        ...(offerQ && { customOfferLine: offerQ }),
        ...(includeAiContext && { customAiNotes }),
        ...(scheduledFor && { scheduledFor: new Date(scheduledFor).toISOString() }),
      }),
    {
      invalidate: [['broadcasts']],
      success: (res) => `Broadcast ${res.code} created`,
      onSuccess: (res) => setCreatedBroadcast(res),
    },
  );

  const approveAndSend = useApiMutation(
    (id: string) => api.post<BroadcastItem>(`/broadcasts/${id}/approve`, { confirmSend: true }),
    {
      invalidate: [['broadcasts'], ['overview']],
      success: (res) =>
        res.status === 'PENDING_SECOND_APPROVAL'
          ? `${res.code}: 1st admin approved. Needs 2nd admin (>500 farmers).`
          : `${res.code} dispatched to ${res.sentCount} farmer(s)!`,
      onSuccess: (res) => {
        setConfirmSendOpen(false);
        setCreatedBroadcast(res);
        if (res.status === 'COMPLETED' || res.status === 'SCHEDULED') onClose();
      },
    },
  );

  const titleValid = title.trim().length >= 3;

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        wide
        title="Send market price update"
        description="Each farmer gets only their own 2 nearest mandis and crops grown, in their language. Nothing sends without admin approval."
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-ink-500">Step {step} of 4</div>
            <div className="flex items-center gap-2">
              {step > 1 && !createdBroadcast && (
                <Button
                  variant="secondary"
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                >
                  Back
                </Button>
              )}
              {step < 4 && (
                <Button
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                  disabled={
                    !titleValid ||
                    !previewCurrent ||
                    previewQuery.isFetching ||
                    (preview?.totalEligible ?? 0) === 0
                  }
                >
                  Next step
                </Button>
              )}
              {step === 4 && !createdBroadcast && (
                <Button
                  disabled={!titleValid || !previewCurrent || previewQuery.isFetching}
                  loading={createDraft.isPending}
                  onClick={() => createDraft.mutate(undefined)}
                >
                  Create &amp; queue for approval
                </Button>
              )}
              {createdBroadcast && admin && createdBroadcast.status !== 'COMPLETED' && (
                <Button loading={approveAndSend.isPending} onClick={() => setConfirmSendOpen(true)}>
                  <Send className="size-4" aria-hidden />
                  {createdBroadcast.requiresSecondApproval && !createdBroadcast.approvedBy
                    ? '1st Admin Approve'
                    : createdBroadcast.requiresSecondApproval
                      ? '2nd Admin Approve & Send'
                      : 'Approve & Send now'}
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-2 text-xs">
            {(
              [
                '1. Audience',
                '2. Regions & AI',
                '3. Channel & Time',
                '4. Review & Approve',
              ] as const
            ).map((lbl, idx) => (
              <div
                key={lbl}
                className={`rounded-md border px-2.5 py-2 text-center font-medium ${
                  step === idx + 1
                    ? 'border-neel-700 bg-neel-50 text-neel-900'
                    : 'border-ink-200 text-ink-500'
                }`}
              >
                {lbl}
              </div>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <Field
                label="Broadcast title"
                required
                error={!titleValid ? 'Title must be at least 3 characters' : undefined}
              >
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="State">
                  <Select
                    options={STATE_OPTIONS}
                    placeholder="All states"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                  />
                </Field>
                <Field label="District">
                  <Input
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Garhwa"
                  />
                </Field>
                <Field label="Loyalty segment">
                  <Select
                    placeholder="All segments"
                    options={LOYALTY_SEGMENTS.map((s) => ({ value: s, label: humanize(s) }))}
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                  />
                </Field>
                <Field label="Crop">
                  <Input
                    value={crop}
                    onChange={(e) => setCrop(e.target.value)}
                    placeholder="e.g. Chana"
                  />
                </Field>
              </div>
              <Button
                size="sm"
                variant="secondary"
                loading={previewQuery.isFetching}
                onClick={() => void previewQuery.refetch()}
              >
                Recalculate live audience
              </Button>
              {previewQuery.error && (
                <p role="alert" className="text-sm text-sindoor-700">
                  Could not calculate the audience: {previewQuery.error.message}
                </p>
              )}

              {preview && (
                <div className="rounded-lg border border-neel-200 bg-neel-50/70 p-4 text-sm">
                  <p className="font-semibold text-neel-950">
                    {formatNumber(preview.totalEligible)} farmer
                    {preview.totalEligible === 1 ? '' : 's'} in {preview.priceRegionCount} price
                    region(s)
                  </p>
                  <p className="mt-1 text-xs text-ink-600">
                    {preview.whatsappCount} on WhatsApp · {preview.smsOnlyCount} SMS fallback ·{' '}
                    {preview.excludedCount} automatically excluded (opted-out, no consent, or
                    messaged in last 24h)
                  </p>
                  {preview.requiresSecondApproval && (
                    <p className="mt-2 inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                      <AlertTriangle className="size-3.5" aria-hidden /> Above 500 recipients — a
                      second admin must approve before dispatch.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 2 && preview && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-sm text-ink-800">
                  <input
                    type="checkbox"
                    checked={includeAiContext}
                    onChange={(e) => setIncludeAiContext(e.target.checked)}
                  />
                  Include optional AI one-line market trend per region
                </label>
                <span className="text-xs text-ink-500">
                  Meta template variables exclude line breaks automatically.
                </span>
              </div>

              <Field label="Optional custom buying offer suffix (1 line max)">
                <Input
                  value={customOfferLine}
                  onChange={(e) => setCustomOfferLine(e.target.value)}
                  placeholder="e.g. मक्का और चना का खरीद भाव इस सप्ताह +₹50 बढ़ा है।"
                />
              </Field>

              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {preview.regions.map((r) => (
                  <div
                    key={r.regionKey}
                    className="rounded-lg border border-ink-200 bg-white p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-neel-900">
                        {r.regionKey} ({r.recipientCount} farmer{r.recipientCount === 1 ? '' : 's'})
                      </span>
                      <Badge tone="accent">
                        Agahani offer: {r.agahaniOfferInr ? formatInr(r.agahaniOfferInr) : '—'}/qtl
                      </Badge>
                    </div>
                    <pre className="mt-2 whitespace-pre-wrap rounded bg-ink-50 p-2.5 font-sans text-xs text-ink-800">
                      {r.sampleHindiText}
                    </pre>
                    {includeAiContext && (
                      <div className="mt-2 flex items-center gap-2">
                        <Badge tone="neutral">
                          <Sparkles className="mr-1 inline size-3" aria-hidden /> AI-drafted line
                        </Badge>
                        <Input
                          value={aiNoteFor(r.regionKey, r.aiContextDraft)}
                          onChange={(e) =>
                            setNoteEdits((prev) => ({ ...prev, [r.regionKey]: e.target.value }))
                          }
                          maxLength={180}
                          aria-label={`AI note for ${r.regionKey}`}
                          className="h-8 text-xs"
                          placeholder="Optional editable 1-line note..."
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary delivery channel">
                  <Select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as BroadcastChannel)}
                    options={BROADCAST_CHANNELS.map((c) => ({
                      value: c,
                      label: c === 'WHATSAPP' ? 'WhatsApp first (30m SMS fallback)' : c,
                    }))}
                  />
                </Field>
                <Field label="Schedule time (leave blank to send immediately after approval)">
                  <Input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                  />
                </Field>
              </div>
              {preview?.outsideTraiWindow && !scheduledFor && (
                <div className="flex items-center gap-2 rounded-lg border border-sindoor-300 bg-sindoor-50 p-3 text-xs text-sindoor-900">
                  <Clock className="size-4 shrink-0" aria-hidden />
                  Current IST time is outside TRAI promotional messaging hours (9:00 AM – 8:00 PM
                  IST). Set a scheduled send time inside that window before approving.
                </div>
              )}
            </div>
          )}

          {step === 4 && preview && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm">
                <span>
                  Recipients: <strong>{preview.totalEligible}</strong> ({preview.whatsappCount}{' '}
                  WhatsApp, {preview.smsOnlyCount} SMS)
                </span>
                <span>
                  Estimated provider cost:{' '}
                  <strong>{formatInr(preview.estimatedCostInr, true)}</strong>
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                  5 rendered sample messages
                </p>
                {preview.sampleMessages.map((s) => (
                  <div key={s.farmerCode} className="rounded border border-ink-200 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between font-medium text-ink-800">
                      <span>
                        {s.farmerName} ({s.farmerCode})
                      </span>
                      <Badge>{s.channel}</Badge>
                    </div>
                    <p className="whitespace-pre-line text-ink-700">{s.text}</p>
                  </div>
                ))}
              </div>

              {createdBroadcast && (
                <div className="flex items-center gap-2 rounded-lg border border-dhaan-300 bg-dhaan-50 p-3 text-sm text-dhaan-900">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                  <span>
                    Draft <strong>{createdBroadcast.code}</strong> saved (
                    {humanize(createdBroadcast.status)}).
                    {!admin && ' Ask an Admin to approve & dispatch.'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmSendOpen}
        onClose={() => setConfirmSendOpen(false)}
        title="Confirm broadcast approval & send"
        description={
          createdBroadcast
            ? `Approve ${createdBroadcast.code} ("${createdBroadcast.title}") to ${preview?.totalEligible ?? 0} farmers (est. ${formatInr(createdBroadcast.estimatedCostInr, true)})?`
            : ''
        }
        confirmLabel="Confirm & send"
        tone="primary"
        loading={approveAndSend.isPending}
        onConfirm={() => {
          if (createdBroadcast) approveAndSend.mutate(createdBroadcast.id);
        }}
      />
    </>
  );
}
