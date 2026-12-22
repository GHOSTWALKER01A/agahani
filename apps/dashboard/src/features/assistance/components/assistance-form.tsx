'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, FormProvider, useForm, useWatch, type FieldValues } from 'react-hook-form';
import {
  ASSISTANCE_TYPE_NATURE,
  CreateAssistanceSchema,
  fullName,
  humanize,
  type AssistanceListItem,
  type AssistanceType,
  type CreateAssistanceData,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { useResourceTypes } from '@/features/resources/api/resources.queries';
import { applyServerErrors, zodFormResolver } from '@/core/utils/forms';
import { todayInput } from '@/core/utils/format';
import { OPT } from '@/core/utils/options';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { Field } from '@/shared/components/ui/field';
import { Segmented } from '@/shared/components/ui/segmented';
import {
  DateField,
  NumberField,
  SelectField,
  SwitchField,
  TagsField,
  TextField,
  TextareaField,
} from '@/shared/components/forms/fields';
import { FarmerPickerField, FpoPickerField } from '@/shared/components/forms/pickers';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';

export interface AssistancePrefill {
  farmerId?: string;
  fpoId?: string;
  requestId?: string;
  requestLabel?: string;
  title?: string;
  resourceTypeId?: string;
  quantity?: number | null;
  unit?: string | null;
}

const NATURE_HELP: Record<string, string> = {
  IN_KIND: 'Material handed over: seed, fertiliser, bags, equipment.',
  ECONOMIC: 'Money that reached the farmer: credit, advance, premium over mandi, assured purchase.',
  SERVICE: 'Know-how or facilitation: training, soil tests, scheme enrolment, transport.',
};

/** Initial values for a new record. Only read on mount: the sheet body mounts fresh each time it opens. */
function assistanceDefaults(prefill: AssistancePrefill) {
  return {
    farmerId: prefill.farmerId ?? '',
    fpoId: prefill.fpoId ?? '',
    requestId: prefill.requestId ?? '',
    title: prefill.title ?? '',
    resourceTypeId: prefill.resourceTypeId ?? '',
    quantity: prefill.quantity ?? '',
    unit: prefill.unit ?? '',
    nature: 'IN_KIND',
    status: 'DELIVERED',
    deliveredOn: todayInput(),
    beneficiaryCount: 1,
    isRepayable: false,
    fundingSource: 'Agahani',
    evidenceUrls: [],
  };
}

type AssistanceFormProps = {
  open: boolean;
  onClose: () => void;
  prefill?: AssistancePrefill;
  onCreated?: (a: AssistanceListItem) => void;
};

/** Mounts the form only while open, so every opening starts from the prefill (no reset effect). */
export function AssistanceForm(props: AssistanceFormProps) {
  return props.open ? <AssistanceFormBody {...props} /> : null;
}

function AssistanceFormBody({ open, onClose, prefill = {}, onCreated }: AssistanceFormProps) {
  const [beneficiary, setBeneficiary] = useState<'farmer' | 'fpo'>(
    prefill.fpoId && !prefill.farmerId ? 'fpo' : 'farmer',
  );
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateAssistanceSchema),
    defaultValues: assistanceDefaults(prefill),
  });
  const { data: farmer } = useQuery({
    ...farmerQueries.detail(prefill.farmerId ?? ''),
    enabled: !!prefill.farmerId,
  });
  const { data: fpo } = useQuery({
    ...fpoQueries.detail(prefill.fpoId ?? ''),
    enabled: !!prefill.fpoId,
  });
  const farmerInitial = useMemo(
    () => (farmer ? { id: farmer.id, label: fullName(farmer), sub: farmer.code } : null),
    [farmer],
  );
  const fpoInitial = useMemo(
    () => (fpo ? { id: fpo.id, label: fpo.name, sub: fpo.code } : null),
    [fpo],
  );
  const { data: types } = useResourceTypes();

  const type = useWatch({ control: form.control, name: 'type' }) as AssistanceType | undefined;
  const nature = useWatch({ control: form.control, name: 'nature' });
  const repayable = useWatch({ control: form.control, name: 'isRepayable' });
  const status = useWatch({ control: form.control, name: 'status' });

  // The last title this form filled in itself. While the title still equals it (or is empty),
  // changing the type keeps the title in step; once staff type their own, it is left alone.
  const autoTitle = useRef<string | null>(null);

  // Choosing a type pre-selects its usual nature (staff can still change it).
  useEffect(() => {
    if (!type) return;
    if (!form.getFieldState('nature').isDirty)
      form.setValue('nature', ASSISTANCE_TYPE_NATURE[type]);
    const title = form.getValues('title');
    if (!title || title === autoTitle.current) {
      autoTitle.current = humanize(type);
      form.setValue('title', autoTitle.current);
    }
    if (ASSISTANCE_TYPE_NATURE[type] === 'SERVICE') form.setValue('isRepayable', false);
  }, [type, form]);

  const create = useApiMutation(
    (body: CreateAssistanceData) => api.post<AssistanceListItem>('/assistance', body),
    {
      invalidate: writes.assistance(),
      success: (a) => `${a.code} recorded`,
      onSuccess: (a) => {
        onClose();
        onCreated?.(a);
      },
      onError: (err) => applyServerErrors(err, form.setError),
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Record assistance"
      description={
        prefill.requestLabel
          ? `For request ${prefill.requestLabel}`
          : 'Material, money or services Agahani delivered to a farmer or FPO.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="assistance-form" loading={create.isPending}>
            Record assistance
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id="assistance-form"
          onSubmit={form.handleSubmit((v) => create.mutate(v as CreateAssistanceData))}
          className="space-y-5"
          noValidate
        >
          <Field label="Received by">
            <Segmented
              label="Received by"
              value={beneficiary}
              onChange={(v) => {
                setBeneficiary(v);
                form.setValue(v === 'farmer' ? 'fpoId' : 'farmerId', '');
              }}
              options={[
                { value: 'farmer', label: 'A farmer' },
                { value: 'fpo', label: 'An FPO' },
              ]}
            />
          </Field>
          {beneficiary === 'farmer' ? (
            <FarmerPickerField name="farmerId" label="Farmer" required initial={farmerInitial} />
          ) : (
            <FpoPickerField name="fpoId" label="FPO" required initial={fpoInitial} />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              name="type"
              label="What kind of help"
              required
              options={OPT.assistanceType}
            />
            <Field label="Nature" hint={nature ? NATURE_HELP[nature] : undefined}>
              <Controller
                name="nature"
                control={form.control}
                render={({ field }) => (
                  <Segmented
                    label="Nature"
                    value={field.value}
                    onChange={(v) => field.onChange(v)}
                    options={OPT.assistanceNature}
                    size="sm"
                  />
                )}
              />
            </Field>
          </div>
          <TextField name="title" label="Title" required />
          <TextareaField name="description" label="Description" rows={3} />

          {nature !== 'SERVICE' && (
            <div className="grid gap-4 rounded-lg bg-ink-50 p-4 sm:grid-cols-3">
              <SelectField
                name="resourceTypeId"
                label="Resource type"
                options={(types?.items ?? []).map((t) => ({
                  value: t.id,
                  label: `${t.code}: ${t.name}`,
                }))}
                placeholder="Not linked"
                className="sm:col-span-3"
              />
              <NumberField
                name="quantity"
                label="Quantity"
                required={nature === 'IN_KIND'}
                min={0}
              />
              <SelectField name="unit" label="Unit" options={OPT.unit} />
              <NumberField name="beneficiaryCount" label="People helped" step="1" min={1} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              name="amountInr"
              label={nature === 'ECONOMIC' ? 'Amount' : 'Value'}
              required={nature === 'ECONOMIC' || repayable}
              suffix="₹"
              min={0}
              hint={nature === 'IN_KIND' ? 'Market value of what was delivered' : undefined}
            />
            <NumberField
              name="farmerBenefitInr"
              label="Estimated benefit to the farmer"
              suffix="₹"
              min={0}
              hint="e.g. premium per quintal × quantity"
            />
            {nature === 'SERVICE' && (
              <NumberField name="beneficiaryCount" label="People helped" step="1" min={1} />
            )}
          </div>

          {nature !== 'SERVICE' && (
            <div className="space-y-4 rounded-lg border border-ink-200 p-4">
              <SwitchField
                name="isRepayable"
                label="To be repaid"
                description="Input credit or advances recovered later, in cash or against produce"
              />
              {repayable && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField name="repaymentDueDate" label="Repayment due on" required />
                  <NumberField
                    name="interestRatePct"
                    label="Interest"
                    suffix="% a year"
                    min={0}
                    max={36}
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              name="status"
              label="Status"
              options={OPT.assistanceStatus.filter((o) => o.value !== 'VERIFIED')}
              placeholder={null}
              hint="An admin verifies it afterwards"
            />
            <DateField name="deliveredOn" label="Delivered on" required={status === 'DELIVERED'} />
            <SelectField name="season" label="Season" options={OPT.season} />
          </div>
          <TextField
            name="fundingSource"
            label="Funded by"
            placeholder="Agahani, CSR partner, government scheme…"
          />
          <TagsField
            name="evidenceUrls"
            label="Evidence links"
            placeholder="Paste a link to a photo, receipt or signed slip and press Enter"
          />
          <TextareaField name="notes" label="Notes" rows={2} />
        </form>
      </FormProvider>
    </Sheet>
  );
}
