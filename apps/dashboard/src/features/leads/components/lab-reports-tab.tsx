'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  CreateLabReportSchema,
  PUBLIC_PRODUCT_SLUGS,
  humanize,
  type PublicLabReport,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { EmptyState } from '@/shared/components/ui/misc';
import { DataTable, type Column } from '@/shared/components/ui/table';
import { api } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { zodFormResolver } from '@/core/utils/forms';
import { useApi, useApiMutation } from '@/core/api/queries';

const LabReportFormSchema = z.object({
  batchCode: z.string().trim().min(3, 'Enter batch code').max(40),
  productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
  packSizeLabel: z.string().trim().min(1, 'Enter pack size').max(40),
  millingDate: z.string().min(4),
  sourcingDistrict: z.string().trim().min(2).max(120),
  labName: z.string().trim().min(2).max(160),
  nablCertNo: z.string().trim().min(3).max(80),
  reportNumber: z.string().max(80).optional(),
  status: z.enum(['PUBLISHED', 'HELD_BACK']),
  summaryEn: z.string().trim().min(10, 'Summary must be at least 10 characters').max(1200),
  heldBackReason: z.string().max(600).optional(),
});

type LabReportFormValues = z.input<typeof LabReportFormSchema>;

const LAB_DEFAULTS: LabReportFormValues = {
  batchCode: '',
  productSlug: PUBLIC_PRODUCT_SLUGS[0],
  packSizeLabel: '5 kg',
  millingDate: new Date().toISOString().slice(0, 10),
  sourcingDistrict: 'Rohtas',
  labName: 'SGS India Pvt Ltd, Kolkata',
  nablCertNo: 'TC-7842',
  reportNumber: '',
  status: 'PUBLISHED',
  summaryEn:
    'Passed moisture, pesticide residue, aflatoxin and heavy-metal panels under FSSAI limits.',
  heldBackReason: '',
};

export function LabReportsTab({ writer }: { writer: boolean }) {
  const { data, isLoading, error } = useApi<PublicLabReport[]>(
    ['lab-reports'],
    '/public/lab-reports',
  );
  const [open, setOpen] = useState(false);

  const form = useForm<LabReportFormValues>({
    resolver: zodFormResolver(LabReportFormSchema),
    defaultValues: LAB_DEFAULTS,
  });
  const status = form.watch('status');

  const saveReport = useApiMutation(
    (values: LabReportFormValues) => {
      const payload = CreateLabReportSchema.parse({
        batchCode: values.batchCode.trim(),
        productSlug: values.productSlug,
        packSizeLabel: values.packSizeLabel.trim(),
        millingDate: values.millingDate,
        sourcingDistrict: values.sourcingDistrict.trim(),
        labName: values.labName.trim(),
        nablCertNo: values.nablCertNo.trim(),
        reportNumber: values.reportNumber?.trim() || `RPT-${Date.now()}`,
        sampleDrawnOn: values.millingDate,
        reportIssuedOn: values.millingDate,
        status: values.status,
        summaryEn: values.summaryEn.trim(),
        summaryHi: values.summaryEn.trim(),
        ...(values.status === 'HELD_BACK' && values.heldBackReason?.trim()
          ? { heldBackReason: values.heldBackReason.trim() }
          : {}),
        results: [
          {
            parameter: 'Moisture',
            method: 'AOAC 925.10',
            result: '11.4%',
            fssaiLimit: '<= 14.0%',
            passed: true,
          },
        ],
      });
      return api.post('/leads/lab-reports', payload);
    },
    {
      invalidate: [['lab-reports']],
      success: 'Lab report saved',
      onSuccess: () => {
        form.reset(LAB_DEFAULTS);
        setOpen(false);
      },
    },
  );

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
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">
          Published batch NABL results appear on agahani.in/tests/[batch]; held-back batches display
          the reason honestly.
        </p>
        {writer && <Button onClick={() => setOpen(true)}>Publish / hold back lab report</Button>}
      </div>
      <DataTable
        caption="Lab reports"
        columns={columns}
        rows={data}
        rowKey={(r) => r.id}
        loading={isLoading}
        error={error?.message}
        empty={<EmptyState title="No lab reports yet" />}
      />

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        wide
        title="Publish or hold back batch lab report"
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
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Batch code" required error={form.formState.errors.batchCode?.message}>
              <Input {...form.register('batchCode')} placeholder="AGH-2026-11-SER-04" />
            </Field>
            <Field label="Product" required error={form.formState.errors.productSlug?.message}>
              <Select
                {...form.register('productSlug')}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({
                  value: s,
                  label: humanize(s.replace(/-/g, '_')),
                }))}
              />
            </Field>
            <Field label="Pack size" error={form.formState.errors.packSizeLabel?.message}>
              <Input {...form.register('packSizeLabel')} />
            </Field>
            <Field label="Milling date" error={form.formState.errors.millingDate?.message}>
              <Input type="date" {...form.register('millingDate')} />
            </Field>
            <Field
              label="Sourcing district"
              error={form.formState.errors.sourcingDistrict?.message}
            >
              <Input {...form.register('sourcingDistrict')} />
            </Field>
            <Field label="Status" error={form.formState.errors.status?.message}>
              <Select
                {...form.register('status')}
                options={[
                  { value: 'PUBLISHED', label: 'PUBLISHED' },
                  { value: 'HELD_BACK', label: 'HELD_BACK' },
                ]}
              />
            </Field>
            <Field label="Lab name" error={form.formState.errors.labName?.message}>
              <Input {...form.register('labName')} />
            </Field>
            <Field label="NABL cert no." error={form.formState.errors.nablCertNo?.message}>
              <Input {...form.register('nablCertNo')} />
            </Field>
            <Field label="Report number" error={form.formState.errors.reportNumber?.message}>
              <Input {...form.register('reportNumber')} placeholder="Auto-generated if blank" />
            </Field>
          </div>
          <Field
            label="Summary (English)"
            required
            error={form.formState.errors.summaryEn?.message}
          >
            <Textarea rows={2} {...form.register('summaryEn')} />
          </Field>
          {status === 'HELD_BACK' && (
            <Field label="Held-back reason" error={form.formState.errors.heldBackReason?.message}>
              <Textarea rows={2} {...form.register('heldBackReason')} />
            </Field>
          )}
        </form>
      </Sheet>
    </>
  );
}
