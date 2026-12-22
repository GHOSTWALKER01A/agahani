'use client';

import { useMemo, useState } from 'react';
import { Controller, FormProvider, useForm, useWatch, type FieldValues } from 'react-hook-form';
import {
  CreateRequestSchema,
  REQUEST_SLA_HOURS,
  fullName,
  type CreateRequestData,
  type Priority,
  type RequestListItem,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { useAssignableUsers } from '@/features/team/api/users.queries';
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
  TextField,
  TextareaField,
} from '@/shared/components/forms/fields';
import { FarmerPickerField, FpoPickerField } from '@/shared/components/forms/pickers';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: (r: RequestListItem) => void;
  farmerId?: string;
  fpoId?: string;
}

const slaText = (p: Priority) => {
  const h = REQUEST_SLA_HOURS[p];
  return h <= 72 ? `${h} hours` : `${h / 24} days`;
};

/** Mounts the form only while open, so every opening starts from the prefill (no reset effect). */
export function RequestForm(props: Props) {
  return props.open ? <RequestFormBody {...props} /> : null;
}

function RequestFormBody({ open, onClose, onCreated, farmerId, fpoId }: Props) {
  const [raisedBy, setRaisedBy] = useState<'farmer' | 'fpo'>(fpoId && !farmerId ? 'fpo' : 'farmer');
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateRequestSchema),
    defaultValues: {
      kind: 'REQUIREMENT',
      priority: 'MEDIUM',
      channel: 'FIELD_VISIT',
      farmerId: farmerId ?? '',
      fpoId: fpoId ?? '',
      attachments: [],
    },
  });
  const { data: farmer } = useQuery({
    ...farmerQueries.detail(farmerId ?? ''),
    enabled: !!farmerId,
  });
  const { data: fpo } = useQuery({ ...fpoQueries.detail(fpoId ?? ''), enabled: !!fpoId });
  const farmerInitial = useMemo(
    () =>
      farmer
        ? { id: farmer.id, label: fullName(farmer), sub: `${farmer.code}, ${farmer.village}` }
        : null,
    [farmer],
  );
  const fpoInitial = useMemo(
    () => (fpo ? { id: fpo.id, label: fpo.name, sub: fpo.code } : null),
    [fpo],
  );
  const { data: users } = useAssignableUsers();
  const { data: types } = useResourceTypes();
  const kind = useWatch({ control: form.control, name: 'kind' });
  const priority = useWatch({ control: form.control, name: 'priority' }) as Priority;

  const create = useApiMutation(
    (body: CreateRequestData) => api.post<RequestListItem>('/requests', body),
    {
      invalidate: writes.request(),
      success: (r) => `Request ${r.ticketNo} logged`,
      onSuccess: (r) => {
        onClose();
        onCreated?.(r);
      },
      onError: (err) => applyServerErrors(err, form.setError),
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log a request"
      description="An issue a farmer is facing, or something they need from Agahani."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="request-form" loading={create.isPending}>
            Log request
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id="request-form"
          onSubmit={form.handleSubmit((v) => create.mutate(v as CreateRequestData))}
          className="space-y-5"
          noValidate
        >
          <Field label="Raised by">
            <Segmented
              label="Raised by"
              value={raisedBy}
              onChange={(v) => {
                setRaisedBy(v);
                form.setValue(v === 'farmer' ? 'fpoId' : 'farmerId', '');
              }}
              options={[
                { value: 'farmer', label: 'A farmer' },
                { value: 'fpo', label: 'An FPO' },
              ]}
            />
          </Field>
          {raisedBy === 'farmer' ? (
            <FarmerPickerField
              name="farmerId"
              label="Farmer"
              required
              initial={farmerInitial}
              hint="Their FPO is linked automatically"
            />
          ) : (
            <FpoPickerField name="fpoId" label="FPO" required initial={fpoInitial} />
          )}
          <Field label="Type of request">
            <Controller
              name="kind"
              control={form.control}
              render={({ field }) => (
                <Segmented
                  label="Type of request"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'REQUIREMENT', label: 'Requirement' },
                    { value: 'ISSUE', label: 'Issue' },
                  ]}
                />
              )}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField name="category" label="Category" required options={OPT.requestCategory} />
            <SelectField
              name="channel"
              label="Received via"
              options={OPT.channel}
              placeholder={null}
            />
          </div>
          <TextField
            name="title"
            label="Short title"
            required
            placeholder={
              kind === 'ISSUE'
                ? 'Pod borer seen in chana field'
                : 'Certified Katarni seed for kharif'
            }
          />
          <TextareaField
            name="description"
            label="Details"
            required
            rows={4}
            placeholder="What happened or what is needed, how much, by when, and anything already tried."
          />
          <Field
            label="Priority"
            hint={priority ? `Response due within ${slaText(priority)}` : undefined}
          >
            <Controller
              name="priority"
              control={form.control}
              render={({ field }) => (
                <Segmented
                  label="Priority"
                  value={field.value}
                  onChange={field.onChange}
                  options={OPT.priority}
                  size="sm"
                />
              )}
            />
          </Field>
          {kind === 'REQUIREMENT' && (
            <div className="grid gap-4 rounded-lg bg-ink-50 p-4 sm:grid-cols-2">
              <SelectField
                name="resourceTypeId"
                label="Related resource type"
                options={(types?.items ?? []).map((t) => ({
                  value: t.id,
                  label: `${t.code}: ${t.name}`,
                }))}
                placeholder="Not linked"
                className="sm:col-span-2"
              />
              <NumberField name="quantity" label="Quantity" min={0} />
              <SelectField name="unit" label="Unit" options={OPT.unit} />
              <NumberField name="estimatedValueInr" label="Estimated value" suffix="₹" min={0} />
              <DateField name="neededBy" label="Needed by" min={todayInput()} />
            </div>
          )}
          <SelectField
            name="assignedToId"
            label="Assign to"
            options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))}
            placeholder="Leave unassigned"
          />
        </form>
      </FormProvider>
    </Sheet>
  );
}
