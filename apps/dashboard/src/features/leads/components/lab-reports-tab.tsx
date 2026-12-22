'use client';

import { useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import {
  PUBLIC_PRODUCT_SLUGS,
  humanize,
  type CreateLabReportSchema,
  type PublicLabReport,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { EmptyState } from '@/shared/components/ui/misc';
import { DataTable, type Column } from '@/shared/components/ui/table';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { TableSkeleton } from '@/shared/components/ui/skeletons';
import { api } from '@/core/api/client';
import { formatDate, localDateInput } from '@/core/utils/format';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { siteContentQueries } from '@/features/leads/api/leads.queries';
import { writes } from '@/core/api/invalidation';

const ResultRowSchema = z.object({
  parameter: z.string().trim().min(2, 'Enter the parameter').max(140),
  method: z.string().trim().min(2, 'Enter the test method').max(140),
  result: z.string().trim().min(1, 'Enter the measured result').max(80),
  fssaiLimit: z.string().trim().min(1, 'Enter the FSSAI limit').max(120),
  outcome: z.string().refine((v) => v === 'PASS' || v === 'FAIL', 'Choose pass or fail'),
});

const LabReportFormSchema = z
  .object({
    batchCode: z.string().trim().min(3, 'Enter batch code').max(40),
    productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
    packSizeLabel: z.string().trim().min(1, 'Enter pack size').max(40),
    millingDate: z.string().min(4, 'Enter the milling date'),
    sourcingDistrict: z.string().trim().min(2, 'Enter the sourcing district').max(120),
    labName: z.string().trim().min(2, 'Enter the lab name').max(160),
    nablCertNo: z.string().trim().min(3, 'Enter the NABL certificate number').max(80),
    reportNumber: z.string().trim().min(2, 'Enter the report number printed by the lab').max(80),
    sampleDrawnOn: z.string().min(4, 'Enter the sample date'),
    reportIssuedOn: z.string().min(4, 'Enter the report issue date'),
    status: z.enum(['PUBLISHED', 'HELD_BACK']),
    summaryEn: z.string().trim().min(10, 'Summary must be at least 10 characters').max(1200),
    summaryHi: z.string().trim().min(10, 'Hindi summary must be at least 10 characters').max(1200),
    heldBackReason: z.string().max(600).optional(),
    results: z.array(ResultRowSchema).min(1, 'Add at least one test result'),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'HELD_BACK' && !v.heldBackReason?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['heldBackReason'],
        message: 'Explain why this batch is held back; the reason is shown publicly',
      });
    }
    if (v.sampleDrawnOn && v.reportIssuedOn && v.reportIssuedOn < v.sampleDrawnOn) {
      ctx.addIssue({
        code: 'custom',
        path: ['reportIssuedOn'],
        message: 'The report cannot be issued before the sample was drawn',
      });
    }
  });

type LabReportFormValues = z.input<typeof LabReportFormSchema>;
type CreateLabReportBody = z.input<typeof CreateLabReportSchema>;

const emptyResult = (): LabReportFormValues['results'][number] => ({
  parameter: '',
  method: '',
  result: '',
  fssaiLimit: '',
  // Deliberately unset: the person must state pass or fail for every row.
  outcome: '',
});

/** Fresh defaults each time the sheet opens, so dates are "today" in local time. */
function labDefaults(): LabReportFormValues {
  const today = localDateInput();
  return {
    batchCode: '',
    productSlug: PUBLIC_PRODUCT_SLUGS[0],
    packSizeLabel: '5 kg',
    millingDate: today,
    sourcingDistrict: '',
    labName: '',
    nablCertNo: '',
    reportNumber: '',
    sampleDrawnOn: today,
    reportIssuedOn: today,
    status: 'PUBLISHED',
    summaryEn: '',
    summaryHi: '',
    heldBackReason: '',
    results: [emptyResult()],
  };
}

function toPayload(v: LabReportFormValues): CreateLabReportBody {
  const heldBack = v.status === 'HELD_BACK';
  return {
    batchCode: v.batchCode.trim(),
    productSlug: v.productSlug,
    packSizeLabel: v.packSizeLabel.trim(),
    millingDate: v.millingDate,
    sourcingDistrict: v.sourcingDistrict.trim(),
    labName: v.labName.trim(),
    nablCertNo: v.nablCertNo.trim(),
    reportNumber: v.reportNumber.trim(),
    sampleDrawnOn: v.sampleDrawnOn,
    reportIssuedOn: v.reportIssuedOn,
    status: v.status,
    summaryEn: v.summaryEn.trim(),
    summaryHi: v.summaryHi.trim(),
    ...(heldBack && v.heldBackReason?.trim() ? { heldBackReason: v.heldBackReason.trim() } : {}),
    results: v.results.map((r) => ({
      parameter: r.parameter.trim(),
      method: r.method.trim(),
      result: r.result.trim(),
      fssaiLimit: r.fssaiLimit.trim(),
      passed: r.outcome === 'PASS',
    })),
  };
}

export function LabReportsTab({ writer }: { writer: boolean }) {
  const [open, setOpen] = useState(false);

  const form = useForm<LabReportFormValues>({
    resolver: zodFormResolver(LabReportFormSchema),
    defaultValues: labDefaults(),
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'results' });
  const status = useWatch({ control: form.control, name: 'status' });
  const errors = form.formState.errors;

  const openSheet = () => {
    form.reset(labDefaults());
    setOpen(true);
  };

  const saveReport = useApiMutation(
    (values: LabReportFormValues) => api.post('/leads/lab-reports', toPayload(values)),
    {
      invalidate: writes.labReports(),
      success: 'Lab report saved',
      onSuccess: () => setOpen(false),
    },
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">
          Published batch NABL results appear on agahani.in/tests/[batch]; held-back batches display
          the reason honestly.
        </p>
        {writer && <Button onClick={openSheet}>Publish / hold back lab report</Button>}
      </div>
      {/* Only the table waits for the reports; the header and the publish sheet work meanwhile. */}
      <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
        <LabReportsTable />
      </QueryBoundary>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        wide
        title="Publish or hold back batch lab report"
        description="Copy every value from the signed NABL lab report. Nothing here is filled in for you."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="lab-report-form" loading={saveReport.isPending}>
              Save report
            </Button>
          </>
        }
      >
        <form
          id="lab-report-form"
          onSubmit={form.handleSubmit((v) => saveReport.mutate(v))}
          className="space-y-5"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Batch code" required error={errors.batchCode?.message}>
              <Input {...form.register('batchCode')} placeholder="AGH-2026-11-SER-04" />
            </Field>
            <Field label="Product" required error={errors.productSlug?.message}>
              <Select
                {...form.register('productSlug')}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({
                  value: s,
                  label: humanize(s.replace(/-/g, '_')),
                }))}
              />
            </Field>
            <Field label="Pack size" required error={errors.packSizeLabel?.message}>
              <Input {...form.register('packSizeLabel')} />
            </Field>
            <Field label="Sourcing district" required error={errors.sourcingDistrict?.message}>
              <Input {...form.register('sourcingDistrict')} placeholder="e.g. Rohtas" />
            </Field>
            <Field label="Milling date" required error={errors.millingDate?.message}>
              <Input type="date" {...form.register('millingDate')} />
            </Field>
            <Field label="Status" error={errors.status?.message}>
              <Select
                {...form.register('status')}
                options={[
                  { value: 'PUBLISHED', label: 'Publish results' },
                  { value: 'HELD_BACK', label: 'Hold back batch' },
                ]}
              />
            </Field>
            <Field label="Lab name" required error={errors.labName?.message}>
              <Input {...form.register('labName')} placeholder="As printed on the report" />
            </Field>
            <Field label="NABL cert no." required error={errors.nablCertNo?.message}>
              <Input {...form.register('nablCertNo')} placeholder="e.g. TC-1234" />
            </Field>
            <Field label="Report number" required error={errors.reportNumber?.message}>
              <Input {...form.register('reportNumber')} />
            </Field>
            <Field label="Sample drawn on" required error={errors.sampleDrawnOn?.message}>
              <Input type="date" {...form.register('sampleDrawnOn')} />
            </Field>
            <Field label="Report issued on" required error={errors.reportIssuedOn?.message}>
              <Input type="date" {...form.register('reportIssuedOn')} />
            </Field>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-ink-900">Test results</legend>
            {errors.results?.message && (
              <p role="alert" className="text-sm text-sindoor-700">
                {errors.results.message}
              </p>
            )}
            {fields.map((row, i) => {
              const rowErrors = errors.results?.[i];
              return (
                <div
                  key={row.id}
                  className="grid gap-3 rounded-md border border-ink-200 p-3 sm:grid-cols-[1fr_1fr_0.7fr_0.8fr_0.7fr_auto]"
                >
                  <Field label="Parameter" required error={rowErrors?.parameter?.message}>
                    <Input {...form.register(`results.${i}.parameter`)} placeholder="Moisture" />
                  </Field>
                  <Field label="Method" required error={rowErrors?.method?.message}>
                    <Input {...form.register(`results.${i}.method`)} placeholder="AOAC 925.10" />
                  </Field>
                  <Field label="Result" required error={rowErrors?.result?.message}>
                    <Input {...form.register(`results.${i}.result`)} placeholder="11.4%" />
                  </Field>
                  <Field label="FSSAI limit" required error={rowErrors?.fssaiLimit?.message}>
                    <Input {...form.register(`results.${i}.fssaiLimit`)} placeholder="<= 14.0%" />
                  </Field>
                  <Field label="Outcome" required error={rowErrors?.outcome?.message}>
                    <Select
                      {...form.register(`results.${i}.outcome`)}
                      placeholder="Choose…"
                      options={[
                        { value: 'PASS', label: 'Pass' },
                        { value: 'FAIL', label: 'Fail' },
                      ]}
                    />
                  </Field>
                  <div className="flex items-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(i)}
                      disabled={fields.length === 1}
                      aria-label={`Remove result row ${i + 1}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
              );
            })}
            <Button variant="secondary" size="sm" onClick={() => append(emptyResult())}>
              <Plus className="size-4" aria-hidden />
              Add result row
            </Button>
          </fieldset>

          <Field label="Summary (English)" required error={errors.summaryEn?.message}>
            <Textarea rows={2} {...form.register('summaryEn')} />
          </Field>
          <Field label="Summary (Hindi)" required error={errors.summaryHi?.message}>
            <Textarea rows={2} lang="hi" {...form.register('summaryHi')} />
          </Field>
          {status === 'HELD_BACK' && (
            <Field label="Held-back reason" required error={errors.heldBackReason?.message}>
              <Textarea rows={2} {...form.register('heldBackReason')} />
            </Field>
          )}
        </form>
      </Sheet>
    </>
  );
}

function LabReportsTable() {
  const { data } = useSuspenseQuery(siteContentQueries.labReports());

  const columns: Column<PublicLabReport>[] = [
    {
      key: 'batch',
      header: 'Batch code',
      cell: (r) => <span className="font-medium">{r.batchCode}</span>,
    },
    { key: 'prod', header: 'Product & pack', cell: (r) => `${r.productName} (${r.packSizeLabel})` },
    {
      key: 'lab',
      header: 'NABL lab & cert',
      cell: (r) => (
        <span>
          {r.labName}
          <span className="block text-xs text-ink-500">
            {r.nablCertNo} · {r.reportNumber}
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Visibility',
      cell: (r) => <Badge tone={r.status === 'PUBLISHED' ? 'success' : 'danger'}>{r.status}</Badge>,
    },
    { key: 'date', header: 'Milled', cell: (r) => formatDate(r.millingDate) },
  ];

  return (
    <DataTable
      caption="Lab reports"
      columns={columns}
      rows={data}
      rowKey={(r) => r.id}
      empty={<EmptyState title="No lab reports yet" />}
    />
  );
}
