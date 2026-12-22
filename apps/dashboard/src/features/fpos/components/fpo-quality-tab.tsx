'use client';

import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  PUBLIC_PRODUCT_SLUGS,
  humanize,
  type FpoQualityBand,
  type FpoQualitySummary,
  type LabDocumentItem,
} from '@agahani/shared';
import { Panel } from '@/shared/components/ui/misc';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { api } from '@/core/api/client';
import { isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { toast } from 'sonner';
import { formatDate, localDateInput } from '@/core/utils/format';
import { parseOptionalNumber } from '@/core/utils/forms';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { referenceQueries } from '@/features/settings/api/reference.queries';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';

export function QualityBandBadge({
  band,
  underReview,
}: {
  band?: FpoQualityBand;
  underReview?: boolean;
}) {
  const b = band ?? 'INSUFFICIENT_DATA';
  const map: Record<FpoQualityBand, { label: string; cls: string }> = {
    TRUSTED: {
      label: 'Trusted (Green)',
      cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    },
    GOOD: { label: 'Good (Light green)', cls: 'bg-lime-100 text-lime-900 border-lime-300' },
    WATCH: { label: 'Watch (Amber)', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
    HIGH_RISK: { label: 'High risk (Red)', cls: 'bg-red-100 text-red-900 border-red-300' },
    INSUFFICIENT_DATA: {
      label: 'Not enough data',
      cls: 'bg-stone-100 text-stone-700 border-stone-300',
    },
  };
  const cfg = map[b];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${cfg.cls}`}
      >
        {b === 'TRUSTED' || b === 'GOOD' ? (
          <ShieldCheck className="size-3" aria-hidden />
        ) : b === 'HIGH_RISK' ? (
          <ShieldAlert className="size-3" aria-hidden />
        ) : (
          <AlertTriangle className="size-3" aria-hidden />
        )}
        {cfg.label}
      </span>
      {underReview && (
        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 border border-amber-200">
          Document under review
        </span>
      )}
    </span>
  );
}

interface FpoQualityPanelProps {
  fpoId: string;
  fpoName: string;
  writer: boolean;
}

/** Loads on its own, so a slow or failed quality history never holds up the FPO profile. */
export function FpoQualityPanel(props: FpoQualityPanelProps) {
  return (
    <QueryBoundary variant="panel" fallback={<PanelSkeleton />}>
      <FpoQualityContent {...props} />
    </QueryBoundary>
  );
}

function FpoQualityContent({ fpoId, fpoName, writer }: FpoQualityPanelProps) {
  const { data: user } = useSession();
  const admin = isAdmin(user);

  const { data } = useSuspenseQuery(fpoQueries.quality(fpoId));
  // Only the upload form's lab picker uses this, so it doesn't hold up the panel.
  const { data: labs } = useQuery(referenceQueries.labs());

  const [uploadOpen, setUploadOpen] = useState(false);
  const [reviewDoc, setReviewDoc] = useState<LabDocumentItem | null>(null);

  // Upload form
  // Every value must come from the lab report itself: no sample figures are pre-filled.
  const [productSlug, setProductSlug] = useState<string>('chana-dal');
  const [labId, setLabId] = useState('');
  const [reportNumber, setReportNumber] = useState('');
  const [sampleReceivedOn, setSampleReceivedOn] = useState('');
  const [reportIssuedOn, setReportIssuedOn] = useState(() => localDateInput());
  const [customerNameOnReport, setCustomerNameOnReport] = useState(fpoName);
  const [sampleDescription, setSampleDescription] = useState('');
  const [fileName, setFileName] = useState('');
  const [rawText, setRawText] = useState('');

  // Review state
  const [confirmRedBand, setConfirmRedBand] = useState(false);
  const [adminNote, setAdminNote] = useState('');
  const [editedValues, setEditedValues] = useState<Record<number, string>>({});

  const openUpload = () => {
    setProductSlug('chana-dal');
    setLabId('');
    setReportNumber('');
    setSampleReceivedOn('');
    setReportIssuedOn(localDateInput());
    setCustomerNameOnReport(fpoName);
    setSampleDescription('');
    setFileName('');
    setRawText('');
    setUploadOpen(true);
  };
  const uploadMissing = [
    !reportNumber.trim() && 'report number',
    !customerNameOnReport.trim() && 'customer name',
    !sampleReceivedOn && 'sample received date',
    !reportIssuedOn && 'report issue date',
    !sampleDescription.trim() && 'sample description',
    !rawText.trim() && 'the report file or text',
  ].filter(Boolean) as string[];

  const uploadDoc = useApiMutation(
    () =>
      api.post<LabDocumentItem>('/lab-documents', {
        fpoId,
        productSlug,
        ...(labId && { labId }),
        reportNumber: reportNumber.trim(),
        sampleReceivedOn,
        reportIssuedOn,
        customerNameOnReport: customerNameOnReport.trim(),
        sampleDescription: sampleDescription.trim(),
        fileName: fileName || 'pasted-report.txt',
        pdfBase64OrText: rawText,
      }),
    {
      invalidate: writes.fpoQuality(fpoId),
      success: 'Lab document extracted & integrity-checked',
      onSuccess: (doc) => {
        setUploadOpen(false);
        setReviewDoc(doc);
        const map: Record<number, string> = {};
        doc.results.forEach((r, idx) => {
          map[idx] = String(r.value);
        });
        setEditedValues(map);
      },
    },
  );

  const reviewedValues =
    reviewDoc?.results.map((r, idx) => parseOptionalNumber(editedValues[idx] ?? String(r.value))) ??
    [];
  const missingValues = reviewedValues.filter((v) => v === null).length;

  const confirmDoc = useApiMutation(
    (decision: 'CONFIRMED' | 'CONCERN_RAISED') => {
      if (!reviewDoc) return Promise.reject(new Error('No document selected'));
      return api.post<FpoQualitySummary>(`/lab-documents/${reviewDoc.id}/confirm`, {
        results: reviewDoc.results.map((r, idx) => ({
          parameter: r.parameter,
          method: r.method,
          // Confirm is disabled while any value is missing, so this is always a number here.
          value: reviewedValues[idx] as number,
          unit: r.unit,
        })),
        decision,
        confirmRedBand,
        ...(adminNote.trim() && { adminNote: adminNote.trim() }),
      });
    },
    {
      invalidate: writes.fpoQuality(fpoId),
      success: 'FPO quality evaluation updated',
      onSuccess: () => {
        setReviewDoc(null);
        setConfirmRedBand(false);
        setAdminNote('');
      },
    },
  );

  function handlePdfFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setRawText(String(reader.result ?? ''));
    reader.onerror = () => toast.error(`Could not read ${file.name}`);
    reader.readAsDataURL(file);
  }

  return (
    <>
      <Panel
        title="Quality evidence & lab report pipeline"
        action={
          writer && (
            <Button size="sm" variant="secondary" onClick={openUpload}>
              <Upload className="size-3.5" aria-hidden /> Upload lab PDF
            </Button>
          )
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-ink-50/70 p-3">
            <div className="space-y-1">
              <QualityBandBadge band={data.qualityBand} underReview={data.documentUnderReview} />
              <p className="text-xs text-ink-600">
                12-month score: <strong>{data.qualityScore}/100</strong> · {data.testedLotsCount12m}{' '}
                tested lots · {data.criticalCount12m} critical / {data.majorCount3m} major failures
              </p>
            </div>
            <p className="max-w-xs text-[11px] text-ink-500">
              Bands describe test results & document checks — never accusations. Red High risk
              requires Admin sign-off.
            </p>
          </div>

          {data.documents.length ? (
            <ul className="divide-y divide-ink-100 text-sm">
              {data.documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-ink-900">
                      {d.reportNumber} · {humanize(d.productSlug.replace(/-/g, '_'))}
                    </p>
                    <p className="text-xs text-ink-500">
                      {d.labName ?? 'Unregistered lab'} · issued {formatDate(d.reportIssuedOn)} · AI
                      conf {Math.round(d.aiConfidence * 100)}%
                    </p>
                    {d.integrityConcerns.length > 0 && (
                      <p className="text-xs text-amber-700">{d.integrityConcerns.join(' · ')}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        d.reviewStatus === 'CONFIRMED'
                          ? 'success'
                          : d.reviewStatus === 'CONCERN_RAISED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {humanize(d.reviewStatus)}
                    </Badge>
                    {writer && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setReviewDoc(d);
                          const map: Record<number, string> = {};
                          d.results.forEach((r, idx) => {
                            map[idx] = String(r.value);
                          });
                          setEditedValues(map);
                        }}
                      >
                        <FileText className="size-3.5" aria-hidden /> Review
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">No lab report PDFs uploaded yet for this FPO.</p>
          )}
        </div>
      </Panel>

      {/* Upload & AI Extraction Sheet */}
      <Sheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        wide
        title="Upload lab report for AI extraction"
        description="Extracts parameter values against FSSAI limits and checks file fingerprint, report number reuse, and NABL register."
        footer={
          <>
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={uploadDoc.isPending}
              disabled={uploadMissing.length > 0}
              title={uploadMissing.length ? `Still needed: ${uploadMissing.join(', ')}` : undefined}
              onClick={() => uploadDoc.mutate(undefined)}
            >
              Run AI extraction & checks
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Product tested">
              <Select
                value={productSlug}
                onChange={(e) => setProductSlug(e.target.value)}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({
                  value: s,
                  label: humanize(s.replace(/-/g, '_')),
                }))}
              />
            </Field>
            <Field label="Lab from NABL register">
              <Select
                placeholder="Select verified lab (or leave blank to flag)"
                value={labId}
                onChange={(e) => setLabId(e.target.value)}
                options={(labs ?? []).map((l) => ({
                  value: l.id,
                  label: `${l.name} (${l.nablCertNo})`,
                }))}
              />
            </Field>
            <Field label="Report number" required>
              <Input
                value={reportNumber}
                onChange={(e) => setReportNumber(e.target.value)}
                placeholder="SGS-KOL-2026-..."
              />
            </Field>
            <Field label="Customer name printed on report" required>
              <Input
                value={customerNameOnReport}
                onChange={(e) => setCustomerNameOnReport(e.target.value)}
              />
            </Field>
            <Field label="Sample received on" required>
              <Input
                type="date"
                value={sampleReceivedOn}
                onChange={(e) => setSampleReceivedOn(e.target.value)}
              />
            </Field>
            <Field label="Report issued on" required>
              <Input
                type="date"
                value={reportIssuedOn}
                onChange={(e) => setReportIssuedOn(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Sample description" required>
            <Input
              value={sampleDescription}
              onChange={(e) => setSampleDescription(e.target.value)}
            />
          </Field>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-700">
                Upload PDF / report file or paste text
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-ink-300 bg-white px-2.5 py-1 text-xs hover:bg-ink-50">
                <Upload className="size-3.5" aria-hidden /> Select file
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handlePdfFile}
                  className="sr-only"
                />
              </label>
            </div>
            <Textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                fileName
                  ? `Loaded ${fileName}`
                  : 'Paste the report text here, or select the file above'
              }
              aria-label="Report text"
              className="font-mono text-xs"
            />
            {uploadMissing.length > 0 && (
              <p className="text-xs text-ink-500">Still needed: {uploadMissing.join(', ')}.</p>
            )}
          </div>
        </div>
      </Sheet>

      {/* Side-by-Side Review & Admin Red-Band Gate */}
      <Sheet
        open={Boolean(reviewDoc)}
        onClose={() => setReviewDoc(null)}
        wide
        title={`Review report ${reviewDoc?.reportNumber ?? ''}`}
        description="Verify AI-extracted figures before updating the FPO quality score. High risk bands require Admin confirmation."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewDoc(null)}>
              Close
            </Button>
            {admin && (
              <Button
                variant="ghost"
                className="text-sindoor-700"
                loading={confirmDoc.isPending}
                disabled={missingValues > 0}
                onClick={() => confirmDoc.mutate('CONCERN_RAISED')}
              >
                Flag Document concern
              </Button>
            )}
            <Button
              loading={confirmDoc.isPending}
              disabled={missingValues > 0}
              title={missingValues > 0 ? 'Fill every value before confirming' : undefined}
              onClick={() => confirmDoc.mutate('CONFIRMED')}
            >
              <CheckCircle2 className="size-4" aria-hidden /> Confirm values & recompute band
            </Button>
          </>
        }
      >
        {reviewDoc && (
          <div className="space-y-4">
            {missingValues > 0 && (
              <p
                role="alert"
                className="rounded-lg border border-sindoor-200 bg-sindoor-50 p-3 text-xs text-sindoor-900"
              >
                {missingValues === 1 ? 'One value is' : `${missingValues} values are`} empty or not
                a number. Fill them from the report before confirming.
              </p>
            )}
            {reviewDoc.integrityConcerns.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <p className="font-semibold">Integrity checks raised:</p>
                <ul className="mt-1 list-disc pl-4">
                  {reviewDoc.integrityConcerns.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs">
                <p className="font-semibold text-ink-900">Source document metadata</p>
                <dl className="mt-2 space-y-1.5">
                  <div>
                    <dt className="text-ink-500">File</dt>
                    <dd className="font-mono">{reviewDoc.fileName}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Fingerprint</dt>
                    <dd className="truncate font-mono">{reviewDoc.fileHash}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Lab</dt>
                    <dd>
                      {reviewDoc.labName ?? 'Not in register'} ({reviewDoc.nablCertNo ?? '—'})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Sample → Issue</dt>
                    <dd>
                      {reviewDoc.sampleReceivedOn} → {reviewDoc.reportIssuedOn}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-900">
                  Extracted test results (editable)
                </p>
                {reviewDoc.results.map((r, idx) => (
                  <div
                    key={r.id}
                    className={`rounded border p-2.5 text-xs ${r.confidence < 0.85 ? 'border-amber-300 bg-amber-50/40' : 'border-ink-200'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{r.parameter}</span>
                      <Badge tone={r.passed ? 'success' : 'danger'}>
                        {r.passed ? 'PASS' : `FAIL (${r.severity})`}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.01"
                        value={editedValues[idx] ?? String(r.value)}
                        onChange={(e) => setEditedValues((p) => ({ ...p, [idx]: e.target.value }))}
                        aria-label={`${r.parameter} value`}
                        aria-invalid={reviewedValues[idx] === null || undefined}
                        className="h-8 w-28 text-xs"
                      />
                      <span className="text-ink-600">{r.unit}</span>
                      <span className="ml-auto text-ink-500">
                        Limit:{' '}
                        {r.limitValue != null ? `<= ${r.limitValue} ${r.limitUnit}` : 'None set'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {admin && (
              <div className="space-y-3 rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs">
                <label className="flex items-center gap-2 font-medium text-ink-900">
                  <input
                    type="checkbox"
                    checked={confirmRedBand}
                    onChange={(e) => setConfirmRedBand(e.target.checked)}
                  />
                  Admin confirmation: allow High risk (Red band) if failures meet red threshold
                </label>
                <Field label="Reviewer note">
                  <Textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Evidence review summary or retest instruction..."
                  />
                </Field>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
