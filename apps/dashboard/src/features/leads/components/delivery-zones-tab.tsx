'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  DELIVERY_ZONE_STATUSES,
  DeliveryZoneSchema,
  formatInr,
  type DeliveryZoneItem,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { EmptyState } from '@/shared/components/ui/misc';
import { DataTable, type Column } from '@/shared/components/ui/table';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { TableSkeleton } from '@/shared/components/ui/skeletons';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { siteContentQueries } from '@/features/leads/api/leads.queries';
import { writes } from '@/core/api/invalidation';

const DeliveryZoneFormSchema = z.object({
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a 6-digit Indian pincode'),
  locality: z.string().trim().min(2, 'Primary locality required').max(120),
  city: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(120),
  status: z.enum(DELIVERY_ZONE_STATUSES),
  deliveryDaysText: z.string().max(160),
  orderCutoff: z.string().max(120).optional(),
  minimumOrderInr: z.coerce.number().min(0).max(50_000),
  deliveryFeeInr: z.coerce.number().min(0).max(2000),
});

type DeliveryZoneFormValues = z.input<typeof DeliveryZoneFormSchema>;

const ZONE_DEFAULTS: DeliveryZoneFormValues = {
  pincode: '',
  locality: '',
  city: 'Jamshedpur',
  state: 'Jharkhand',
  status: 'LIVE',
  deliveryDaysText: 'Tuesday, Friday',
  orderCutoff: '6 PM the day before',
  minimumOrderInr: 500,
  deliveryFeeInr: 0,
};

export function DeliveryZonesTab({ writer }: { writer: boolean }) {
  const [open, setOpen] = useState(false);

  const form = useForm<DeliveryZoneFormValues>({
    resolver: zodFormResolver(DeliveryZoneFormSchema),
    defaultValues: ZONE_DEFAULTS,
  });

  const saveZone = useApiMutation(
    (payload: z.output<typeof DeliveryZoneSchema>) => api.post('/leads/delivery-zones', payload),
    {
      invalidate: writes.deliveryZones(),
      success: 'Delivery zone saved',
      onSuccess: () => {
        form.reset(ZONE_DEFAULTS);
        setOpen(false);
      },
    },
  );

  const onValid = (values: DeliveryZoneFormValues) => {
    const localities = values.locality
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = DeliveryZoneSchema.safeParse({
      pincode: values.pincode,
      // The first entry is the primary locality; the full list goes in `localities`.
      locality: localities[0] ?? values.locality.trim(),
      localities,
      city: values.city,
      state: values.state,
      status: values.status,
      deliveryDays: values.deliveryDaysText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      orderCutoff: values.orderCutoff?.trim() || undefined,
      minimumOrderInr: Number(values.minimumOrderInr || 0),
      deliveryFeeInr: Number(values.deliveryFeeInr || 0),
      isActive: true,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      form.setError(
        field === 'localities' || field === 'locality'
          ? 'locality'
          : field === 'deliveryDays'
            ? 'deliveryDaysText'
            : 'root',
        { type: 'validate', message: issue?.message ?? 'Check the delivery zone details' },
      );
      return;
    }
    saveZone.mutate(parsed.data);
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-600">
          Powers the live pincode checker and Jamshedpur corridor on agahani.in.
        </p>
        {writer && <Button onClick={() => setOpen(true)}>Add / update pincode zone</Button>}
      </div>
      {/* Only the table waits for the zones; the header and the add sheet work meanwhile. */}
      <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
        <DeliveryZonesTable />
      </QueryBoundary>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add or update pincode zone"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="delivery-zone-form" loading={saveZone.isPending}>
              Save zone
            </Button>
          </>
        }
      >
        <form id="delivery-zone-form" onSubmit={form.handleSubmit(onValid)} className="space-y-4">
          {form.formState.errors.root?.message && (
            <p role="alert" className="text-sm text-sindoor-700">
              {form.formState.errors.root.message}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="6-digit Pincode" required error={form.formState.errors.pincode?.message}>
              <Input {...form.register('pincode')} placeholder="831005" />
            </Field>
            <Field label="Status" error={form.formState.errors.status?.message}>
              <Select
                {...form.register('status')}
                options={DELIVERY_ZONE_STATUSES.map((s) => ({ value: s, label: s }))}
              />
            </Field>
            <Field
              label="Primary locality"
              required
              error={form.formState.errors.locality?.message}
            >
              <Input {...form.register('locality')} placeholder="Kadma" />
            </Field>
            <Field label="City" error={form.formState.errors.city?.message}>
              <Input {...form.register('city')} />
            </Field>
            <Field label="State" error={form.formState.errors.state?.message}>
              <Input {...form.register('state')} />
            </Field>
            <Field label="Order cutoff" error={form.formState.errors.orderCutoff?.message}>
              <Input {...form.register('orderCutoff')} />
            </Field>
            <Field label="Minimum order (₹)" error={form.formState.errors.minimumOrderInr?.message}>
              <Input type="number" {...form.register('minimumOrderInr')} />
            </Field>
            <Field label="Delivery fee (₹)" error={form.formState.errors.deliveryFeeInr?.message}>
              <Input type="number" {...form.register('deliveryFeeInr')} />
            </Field>
          </div>
          <Field
            label="Delivery days (comma separated)"
            error={form.formState.errors.deliveryDaysText?.message}
          >
            <Input {...form.register('deliveryDaysText')} />
          </Field>
        </form>
      </Sheet>
    </>
  );
}

function DeliveryZonesTable() {
  const { data } = useSuspenseQuery(siteContentQueries.deliveryZones());

  const columns: Column<DeliveryZoneItem>[] = [
    {
      key: 'pincode',
      header: 'Pincode',
      cell: (r) => <span className="font-medium tabular-nums">{r.pincode}</span>,
    },
    {
      key: 'locality',
      header: 'Locality & city',
      cell: (r) => (
        <span>
          {r.locality}, {r.city}, {r.state}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <Badge tone={r.status === 'LIVE' ? 'success' : 'warning'}>{r.status}</Badge>,
    },
    { key: 'days', header: 'Delivery days', cell: (r) => r.deliveryDays.join(', ') || '—' },
    {
      key: 'min',
      header: 'Min order / fee',
      align: 'right',
      cell: (r) =>
        `${r.minimumOrderInr ? formatInr(r.minimumOrderInr) : '₹0'} / ${r.deliveryFeeInr ? formatInr(r.deliveryFeeInr) : 'Free'}`,
    },
  ];

  return (
    <DataTable
      caption="Delivery zones"
      columns={columns}
      rows={data}
      rowKey={(r) => r.id}
      empty={<EmptyState title="No active delivery zones" />}
    />
  );
}
