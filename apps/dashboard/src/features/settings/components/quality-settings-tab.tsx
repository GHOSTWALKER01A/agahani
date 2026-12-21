'use client';

import { useForm } from 'react-hook-form';
import { useSuspenseQueries } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  CreateLabSchema,
  CreateQualityLimitSchema,
  PUBLIC_PRODUCT_SLUGS,
  QUALITY_SEVERITIES,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select } from '@/shared/components/ui/input';
import { Panel } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { referenceQueries } from '@/features/settings/api/reference.queries';
import { writes } from '@/core/api/invalidation';

type CreateLabValues = z.input<typeof CreateLabSchema>;
type CreateLimitValues = z.input<typeof CreateQualityLimitSchema>;

/** Reads with suspense: render inside a QueryBoundary (SettingsManager does). */
export function QualitySettingsTab({ admin }: { admin: boolean }) {
  // Loaded in parallel; the tab shows once both are in.
  const [{ data: labs }, { data: limits }] = useSuspenseQueries({
    queries: [referenceQueries.labs(), referenceQueries.qualityLimits()],
  });

  const labForm = useForm<CreateLabValues>({
    resolver: zodFormResolver(CreateLabSchema),
    defaultValues: { name: '', city: 'Ranchi', nablCertNo: '', validUntil: '2027-12-31' },
  });

  const limitForm = useForm<CreateLimitValues>({
    resolver: zodFormResolver(CreateQualityLimitSchema),
    defaultValues: {
      productSlug: 'chana-dal',
      parameter: '',
      maxLimit: 10,
      unit: '%',
      severity: 'MAJOR',
      source: 'FSSAI',
    },
  });

  const addLab = useApiMutation(
    (values: CreateLabValues) => api.post('/labs', CreateLabSchema.parse(values)),
    {
      invalidate: writes.quality(),
      success: 'NABL lab registered',
      onSuccess: () =>
        labForm.reset({ name: '', city: 'Ranchi', nablCertNo: '', validUntil: '2027-12-31' }),
    },
  );

  const addLimit = useApiMutation(
    (values: CreateLimitValues) =>
      api.post('/quality-limits', CreateQualityLimitSchema.parse(values)),
    {
      invalidate: writes.quality(),
      success: 'FSSAI limit updated',
      onSuccess: () =>
        limitForm.reset({
          productSlug: 'chana-dal',
          parameter: '',
          maxLimit: 10,
          unit: '%',
          severity: 'MAJOR',
          source: 'FSSAI',
        }),
    },
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title={`NABL verified labs (${labs.length})`}>
        <ul className="mb-4 divide-y divide-ink-100 text-sm">
          {labs.map((l) => (
            <li key={l.id} className="flex items-center justify-between py-2">
              <div>
                <p className="font-medium">{l.name}</p>
                <p className="text-xs text-ink-500">
                  {l.nablCertNo} · valid until {l.validUntil}
                </p>
              </div>
              <Badge tone={l.isAccreditationExpired ? 'danger' : 'success'}>
                {l.isAccreditationExpired ? 'Expired' : 'Active'}
              </Badge>
            </li>
          ))}
        </ul>
        {admin && (
          <form
            onSubmit={labForm.handleSubmit((v) => addLab.mutate(v))}
            className="space-y-2 border-t border-ink-100 pt-3"
          >
            <p className="text-xs font-semibold text-ink-800">Register NABL lab</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input placeholder="Lab name" {...labForm.register('name')} className="h-8 text-xs" />
              <Input
                placeholder="NABL Cert No (e.g. TC-9102)"
                {...labForm.register('nablCertNo')}
                className="h-8 text-xs"
              />
              <Input placeholder="City" {...labForm.register('city')} className="h-8 text-xs" />
              <Input type="date" {...labForm.register('validUntil')} className="h-8 text-xs" />
            </div>
            {(labForm.formState.errors.name || labForm.formState.errors.nablCertNo) && (
              <p className="text-xs text-sindoor-700">
                {labForm.formState.errors.name?.message ||
                  labForm.formState.errors.nablCertNo?.message}
              </p>
            )}
            <Button size="sm" type="submit" loading={addLab.isPending}>
              Save lab
            </Button>
          </form>
        )}
      </Panel>

      <Panel title={`FSSAI & Agahani limits (${limits.length})`}>
        <ul className="mb-4 divide-y divide-ink-100 text-xs">
          {limits.map((ql) => (
            <li key={ql.id} className="flex items-center justify-between py-2">
              <span>
                <strong>{ql.productSlug}</strong> · {ql.parameter} &le; {ql.maxLimit} {ql.unit}
              </span>
              <Badge
                tone={
                  ql.severity === 'CRITICAL'
                    ? 'danger'
                    : ql.severity === 'MAJOR'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {ql.severity}
              </Badge>
            </li>
          ))}
        </ul>
        {admin && (
          <form
            onSubmit={limitForm.handleSubmit((v) => addLimit.mutate(v))}
            className="space-y-2 border-t border-ink-100 pt-3"
          >
            <p className="text-xs font-semibold text-ink-800">Add / update parameter limit</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Select
                {...limitForm.register('productSlug')}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({ value: s, label: s }))}
                className="h-8 text-xs"
              />
              <Input
                placeholder="Parameter (e.g. Moisture)"
                {...limitForm.register('parameter')}
                className="h-8 text-xs"
              />
              <Input
                type="number"
                step="0.01"
                placeholder="Max limit"
                {...limitForm.register('maxLimit')}
                className="h-8 text-xs"
              />
              <div className="flex gap-1">
                <Input placeholder="Unit" {...limitForm.register('unit')} className="h-8 text-xs" />
                <Select
                  {...limitForm.register('severity')}
                  options={QUALITY_SEVERITIES.map((s) => ({ value: s, label: s }))}
                  className="h-8 text-xs"
                />
              </div>
            </div>
            {(limitForm.formState.errors.parameter || limitForm.formState.errors.maxLimit) && (
              <p className="text-xs text-sindoor-700">
                {limitForm.formState.errors.parameter?.message ||
                  limitForm.formState.errors.maxLimit?.message}
              </p>
            )}
            <Button size="sm" type="submit" loading={addLimit.isPending}>
              Save limit
            </Button>
          </form>
        )}
      </Panel>
    </div>
  );
}
