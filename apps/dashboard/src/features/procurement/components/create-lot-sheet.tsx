'use client';

import { FormProvider, useForm, useWatch } from 'react-hook-form';
import {
  CreateProcurementLotSchema,
  calculateProcurementSettlement,
  formatInr,
  formatNumber,
  type CreateProcurementLotInput,
  type ProcurementLotItem,
} from '@agahani/shared';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { FarmerPickerField, FpoPickerField } from '@/shared/components/forms/pickers';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';

interface CreateLotSheetProps {
  open: boolean;
  onClose: () => void;
  stores: { id: string; name: string; city: string }[];
  resourceTypes: { id: string; code: string; name: string; unit: string }[];
}

const LOT_DEFAULTS: Partial<CreateProcurementLotInput> = {
  farmerId: '',
  fpoId: '',
  resourceTypeId: '',
  storeId: '',
  grossWeightKg: 500,
  moisturePct: 12,
  foreignMatterPct: 1,
  brokenGrainsPct: 2,
  mandiModalPerQtl: 4200,
  agahaniPremiumPerQtl: 350,
  deductCreditInr: 0,
  overrideReason: '',
  notes: '',
};

export function CreateLotSheet({ open, onClose, stores, resourceTypes }: CreateLotSheetProps) {
  const form = useForm<CreateProcurementLotInput>({
    resolver: zodFormResolver(CreateProcurementLotSchema),
    defaultValues: LOT_DEFAULTS,
  });

  const watched = useWatch({ control: form.control });
  // Pickers search the whole register, so the FPO band check reads the picked records' details
  // instead of a capped lookup list. The API enforces the same High-risk override rule.
  // The schema's input type is loose (it coerces), so narrow the picked ids to strings.
  const farmerId = typeof watched.farmerId === 'string' ? watched.farmerId : '';
  const fpoId = typeof watched.fpoId === 'string' ? watched.fpoId : '';
  const { data: selectedFarmer } = useQuery({
    ...farmerQueries.detail(farmerId),
    enabled: !!farmerId,
  });
  const effectiveFpoId = fpoId || selectedFarmer?.fpo?.id || '';
  const { data: selectedFpo, isFetching: checkingFpo } = useQuery({
    ...fpoQueries.detail(effectiveFpoId),
    enabled: !!effectiveFpoId,
  });
  const isRedBandFpo = selectedFpo?.qualityBand === 'HIGH_RISK';

  const preview = calculateProcurementSettlement({
    grossWeightKg: Number(watched.grossWeightKg || 0),
    moisturePct: Number(watched.moisturePct || 0),
    foreignMatterPct: Number(watched.foreignMatterPct || 0),
    mandiModalPerQtl: Number(watched.mandiModalPerQtl || 0),
    agahaniPremiumPerQtl: Number(watched.agahaniPremiumPerQtl || 0),
    deductCreditInr: Number(watched.deductCreditInr || 0),
  });

  // The resolver has already validated (and coerced) these values with the shared schema.
  const create = useApiMutation(
    (values: CreateProcurementLotInput) =>
      api.post<ProcurementLotItem>('/procurement/lots', values),
    {
      invalidate: writes.procurement(),
      success: (res) => `Lot ${res.code} recorded (Batch ${res.batchCode ?? 'assigned'})`,
      onSuccess: () => {
        form.reset(LOT_DEFAULTS);
        onClose();
      },
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title="Record procurement lot"
      description="Auto-generates a traceable RAW_LOT batch, credits store stock balance, and logs a PRICE_PREMIUM assistance entry when premium > ₹0."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-procurement-lot-form"
            loading={create.isPending}
            disabled={checkingFpo}
          >
            Save procurement lot
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id="create-procurement-lot-form"
          onSubmit={form.handleSubmit((v) => {
            const override = typeof v.overrideReason === 'string' ? v.overrideReason.trim() : '';
            if (isRedBandFpo && override.length < 3) {
              form.setError('overrideReason', {
                type: 'manual',
                message: 'Admin written override reason (min 3 chars) required for High Risk FPO',
              });
              return;
            }
            create.mutate(v);
          })}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FarmerPickerField name="farmerId" label="Farmer (optional if FPO selected)" />
            <FpoPickerField name="fpoId" label="FPO (optional if Farmer selected)" />
            <Field
              label="Resource type"
              required
              error={form.formState.errors.resourceTypeId?.message}
            >
              <Select
                placeholder="Select grain / stock type"
                options={resourceTypes.map((rt) => ({
                  value: rt.id,
                  label: `${rt.code}: ${rt.name}`,
                }))}
                {...form.register('resourceTypeId')}
              />
            </Field>
            <Field label="Receiving store" required error={form.formState.errors.storeId?.message}>
              <Select
                placeholder="Select receiving store"
                options={stores.map((st) => ({ value: st.id, label: `${st.name} (${st.city})` }))}
                {...form.register('storeId')}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Field
              label="Gross weight (kg)"
              required
              error={form.formState.errors.grossWeightKg?.message}
            >
              <Input type="number" step="0.1" min="0" {...form.register('grossWeightKg')} />
            </Field>
            <Field label="Moisture (%)" error={form.formState.errors.moisturePct?.message}>
              <Input type="number" step="0.1" min="0" max="45" {...form.register('moisturePct')} />
            </Field>
            <Field
              label="Foreign matter (%)"
              error={form.formState.errors.foreignMatterPct?.message}
            >
              <Input
                type="number"
                step="0.1"
                min="0"
                max="25"
                {...form.register('foreignMatterPct')}
              />
            </Field>
            <Field label="Broken grains (%)" error={form.formState.errors.brokenGrainsPct?.message}>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="50"
                {...form.register('brokenGrainsPct')}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Mandi modal (₹/qtl)"
              required
              error={form.formState.errors.mandiModalPerQtl?.message}
            >
              <Input type="number" step="10" min="100" {...form.register('mandiModalPerQtl')} />
            </Field>
            <Field
              label="Agahani premium (₹/qtl)"
              error={form.formState.errors.agahaniPremiumPerQtl?.message}
            >
              <Input type="number" step="10" min="0" {...form.register('agahaniPremiumPerQtl')} />
            </Field>
            <Field
              label="Credit recovery deduction (₹)"
              error={form.formState.errors.deductCreditInr?.message}
            >
              <Input type="number" step="10" min="0" {...form.register('deductCreditInr')} />
            </Field>
          </div>

          <div className="rounded-lg border border-haldi-300 bg-haldi-50/70 p-4 text-sm">
            <p className="font-medium text-neel-900">Transparent weighbridge settlement preview</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-4 tabular-nums">
              <div>
                <span className="block text-xs text-ink-500">Net weight</span>
                <span className="font-semibold text-ink-900">
                  {formatNumber(preview.netWeightKg)} kg
                </span>
              </div>
              <div>
                <span className="block text-xs text-ink-500">Quality deduction</span>
                <span className="font-semibold text-sindoor-700">
                  {formatInr(preview.qualityDeductionInr)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-ink-500">Farmer premium</span>
                <span className="font-semibold text-dhaan-700">
                  +{formatInr(preview.farmerBenefitInr)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-ink-500">Net payable</span>
                <span className="font-semibold text-neel-900">
                  {formatInr(preview.netPayableInr)}
                </span>
              </div>
            </div>
          </div>

          <Field
            label="Weighbridge / inspection notes"
            error={form.formState.errors.notes?.message}
          >
            <Textarea
              rows={2}
              {...form.register('notes')}
              placeholder="Lot condition, sack count, moisture meter reading..."
            />
          </Field>
          {isRedBandFpo && (
            <div className="space-y-2 rounded-lg border border-sindoor-300 bg-sindoor-50 p-3 text-xs text-sindoor-900">
              <p className="font-semibold">
                Blocked by quality evidence: {selectedFpo?.name} is currently in High risk (Red)
                quality band.
              </p>
              <Field
                label="Admin written override reason (required to proceed)"
                required
                error={form.formState.errors.overrideReason?.message}
              >
                <Input
                  {...form.register('overrideReason')}
                  placeholder="e.g. Second-lab retest sample passed; awaiting PDF upload..."
                />
              </Field>
            </div>
          )}
        </form>
      </FormProvider>
    </Sheet>
  );
}
