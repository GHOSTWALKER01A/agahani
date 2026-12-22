'use client';

import { useForm } from 'react-hook-form';
import { useSuspenseQueries } from '@tanstack/react-query';
import type { z } from 'zod';
import { CreateMandiSchema, REGION_LEVELS, humanize } from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Panel } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { STATE_OPTIONS } from '@/core/utils/options';
import { useApiMutation } from '@/core/api/queries';
import { referenceQueries } from '@/features/settings/api/reference.queries';
import { writes } from '@/core/api/invalidation';

type CreateMandiValues = z.input<typeof CreateMandiSchema>;

/** Reads with suspense: render inside a QueryBoundary (SettingsManager does). */
export function GeoSettingsTab({ admin }: { admin: boolean }) {
  // Loaded in parallel; the tab shows once all three are in.
  const [{ data: regions }, { data: mandis }, { data: collectionPoints }] = useSuspenseQueries({
    queries: [
      referenceQueries.regions('BLOCK'),
      referenceQueries.mandis(),
      referenceQueries.collectionPoints(),
    ],
  });

  const form = useForm<CreateMandiValues>({
    resolver: zodFormResolver(CreateMandiSchema),
    defaultValues: {
      name: '',
      district: 'Garhwa',
      stateCode: 'JH',
      latitude: 24.162,
      longitude: 83.809,
    },
  });

  const migrateLgd = useApiMutation(
    () =>
      api.post<{ matchedFarmers: number; unmatchedFarmers: number; matchedFpos: number }>(
        '/regions/migrate-lgd',
      ),
    {
      invalidate: writes.geography(),
      success: (r) =>
        `LGD linked ${r.matchedFarmers} farmers & ${r.matchedFpos} FPOs (${r.unmatchedFarmers} unmatched)`,
    },
  );

  const addMandi = useApiMutation(
    (values: CreateMandiValues) => api.post('/mandis', CreateMandiSchema.parse(values)),
    {
      invalidate: writes.geography(),
      success: 'Mandi added',
      onSuccess: () =>
        form.reset({
          name: '',
          district: 'Garhwa',
          stateCode: 'JH',
          latitude: 24.162,
          longitude: 83.809,
        }),
    },
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel
        title={`LGD regions (${regions.length} blocks)`}
        action={
          admin && (
            <Button
              size="sm"
              variant="secondary"
              loading={migrateLgd.isPending}
              onClick={() => migrateLgd.mutate(undefined)}
            >
              Run LGD migration
            </Button>
          )
        }
      >
        <p className="mb-3 text-xs text-ink-500">
          Supported hierarchy levels: {REGION_LEVELS.map(humanize).join(' → ')}
        </p>
        <ul className="divide-y divide-ink-100 text-sm">
          {regions.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span>
                {r.name} ({r.stateCode})
              </span>
              <code className="text-xs text-ink-500">{r.lgdCode}</code>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={`Mandis (${mandis.length}) & collection points (${collectionPoints.length})`}>
        <ul className="mb-4 divide-y divide-ink-100 text-sm">
          {mandis.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-1.5">
              <span className="font-medium">{m.name}</span>
              <span className="text-xs text-ink-500">
                {m.district}, {m.stateCode} · {m.latitude}, {m.longitude}
              </span>
            </li>
          ))}
        </ul>
        {admin && (
          <form
            onSubmit={form.handleSubmit((v) => addMandi.mutate(v))}
            className="space-y-2 border-t border-ink-100 pt-3"
          >
            <p className="text-xs font-semibold text-ink-800">Add mandi</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Input placeholder="Mandi name" {...form.register('name')} className="h-8 text-xs" />
              <Input
                placeholder="District"
                {...form.register('district')}
                className="h-8 text-xs"
              />
              <Select
                options={STATE_OPTIONS}
                {...form.register('stateCode')}
                className="h-8 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="0.001"
                placeholder="Lat"
                {...form.register('latitude')}
                className="h-8 w-28 text-xs"
              />
              <Input
                type="number"
                step="0.001"
                placeholder="Lng"
                {...form.register('longitude')}
                className="h-8 w-28 text-xs"
              />
              <Button size="sm" type="submit" loading={addMandi.isPending}>
                Add mandi
              </Button>
            </div>
            {(form.formState.errors.name ||
              form.formState.errors.latitude ||
              form.formState.errors.longitude) && (
              <p className="text-xs text-sindoor-700">
                {form.formState.errors.name?.message ||
                  form.formState.errors.latitude?.message ||
                  form.formState.errors.longitude?.message}
              </p>
            )}
          </form>
        )}
      </Panel>
    </div>
  );
}
