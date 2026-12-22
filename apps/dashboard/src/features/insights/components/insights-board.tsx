'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Upload } from 'lucide-react';
import { ImportAreaIndicatorsSchema } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Field } from '@/shared/components/ui/field';
import { Select, Textarea } from '@/shared/components/ui/input';
import { Segmented } from '@/shared/components/ui/segmented';
import { Sheet } from '@/shared/components/ui/sheet';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { WhereNextTab } from './where-next-tab';
import { LoyaltySegmentsTab } from './loyalty-tab';
import { NationalMapTab } from './national-map-tab';
import { insightKeys } from '@/core/api/query-keys';

type ImportIndicatorsValues = z.input<typeof ImportAreaIndicatorsSchema>;

const IMPORT_DEFAULTS: ImportIndicatorsValues = {
  areaType: 'PINCODE',
  csvText:
    'areaCode,areaName,district,stateCode,indicator,value,unit,source,year\n831001,Bistupur (831001),East Singhbhum,JH,agahaniDemand,41,leads,Agahani Leads,2026',
};

/** Where-next expansion engine, farmer loyalty segments, and national India network overview. */
export function InsightsBoard() {
  const { data: user } = useSession();
  const writer = canWrite(user);
  const admin = isAdmin(user);

  const [tab, setTab] = useState<'where-next' | 'segments' | 'national'>('where-next');
  const [importOpen, setImportOpen] = useState(false);

  const importForm = useForm<ImportIndicatorsValues>({
    resolver: zodFormResolver(ImportAreaIndicatorsSchema),
    defaultValues: IMPORT_DEFAULTS,
  });

  const importIndicators = useApiMutation(
    (values: ImportIndicatorsValues) =>
      api.post<{ saved: number }>(
        '/area-indicators/import',
        ImportAreaIndicatorsSchema.parse(values),
      ),
    {
      invalidate: [insightKeys.whereNextAll()],
      success: (r) => `Imported ${r.saved} indicator rows`,
      onSuccess: () => setImportOpen(false),
    },
  );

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

      {tab === 'where-next' && <WhereNextTab writer={writer} />}
      {tab === 'segments' && <LoyaltySegmentsTab />}
      {tab === 'national' && <NationalMapTab />}

      <Sheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        wide
        title="Import expansion area indicators (CSV)"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="import-indicators-form"
              loading={importIndicators.isPending}
            >
              Import rows
            </Button>
          </>
        }
      >
        <form
          id="import-indicators-form"
          onSubmit={importForm.handleSubmit((v) => importIndicators.mutate(v))}
          className="space-y-3"
        >
          <Field label="Area unit" error={importForm.formState.errors.areaType?.message}>
            <Select
              {...importForm.register('areaType')}
              options={[
                { value: 'PINCODE', label: 'PINCODE (Sell)' },
                { value: 'BLOCK', label: 'BLOCK (Source)' },
                { value: 'DISTRICT', label: 'DISTRICT (Source)' },
              ]}
            />
          </Field>
          <Field
            label="CSV content (headers: areaCode, areaName, district, stateCode, indicator, value, unit, source, year)"
            error={importForm.formState.errors.csvText?.message}
          >
            <Textarea rows={7} {...importForm.register('csvText')} className="font-mono text-xs" />
          </Field>
        </form>
      </Sheet>
    </>
  );
}
