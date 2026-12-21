'use client';

import { useMemo } from 'react';
import { FormProvider, useForm, useWatch, type FieldValues } from 'react-hook-form';
import {
  CreateStoreSchema,
  DISTRICTS_BY_STATE,
  UpdateStoreSchema,
  type StateCode,
  type StoreItem,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { applyServerErrors, toFormDefaults, zodFormResolver } from '@/core/utils/forms';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import {
  DateField,
  NumberField,
  SelectField,
  TextField,
  TextareaField,
} from '@/shared/components/forms/fields';
import { LocateButton } from '@/shared/components/forms/locate-button';
import { writes } from '@/core/api/invalidation';

/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
export function StoreForm(props: Parameters<typeof StoreFormBody>[0]) {
  return props.open ? <StoreFormBody {...props} /> : null;
}

function StoreFormBody({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: StoreItem | null;
}) {
  const defaults = useMemo<FieldValues>(
    () =>
      editing
        ? toFormDefaults(editing as unknown as Record<string, unknown>, ['openedOn'])
        : {
            type: 'FLAGSHIP',
            status: 'PLANNED',
            stateCode: 'JH',
            city: 'Jamshedpur',
            district: 'East Singhbhum',
          },
    [editing],
  );
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(editing ? UpdateStoreSchema : CreateStoreSchema),
    defaultValues: defaults,
  });
  const stateCode = useWatch({ control: form.control, name: 'stateCode' }) as StateCode | undefined;
  const status = useWatch({ control: form.control, name: 'status' });

  const save = useApiMutation(
    (b: FieldValues) => (editing ? api.patch(`/stores/${editing.id}`, b) : api.post('/stores', b)),
    {
      invalidate: writes.store(),
      success: editing ? 'Store saved' : 'Store added',
      onSuccess: onClose,
      onError: (e) => applyServerErrors(e, form.setError),
    },
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'Add store'}
      description="Agahani shops, counters, milling units and warehouses. Every store appears on the home map."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="store-form" loading={save.isPending}>
            {editing ? 'Save changes' : 'Add store'}
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id="store-form"
          className="space-y-5"
          noValidate
          onSubmit={form.handleSubmit((v) => {
            const { id: _i, code: _c, createdAt: _cr, ...body } = v;
            save.mutate(body);
          })}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              name="name"
              label="Store name"
              required
              placeholder="Agahani Kadma"
              className="sm:col-span-2"
            />
            <SelectField
              name="type"
              label="Type"
              required
              options={OPT.storeType}
              placeholder={null}
            />
            <SelectField
              name="status"
              label="Status"
              required
              options={OPT.storeStatus}
              placeholder={null}
            />
            {(status === 'OPERATIONAL' || editing?.openedOn) && (
              <DateField name="openedOn" label="Opened on" required={status === 'OPERATIONAL'} />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="addressLine" label="Address" required className="sm:col-span-2" />
            <TextField name="locality" label="Locality" placeholder="Kadma, Sonari, Bistupur…" />
            <TextField name="city" label="City" required />
            <SelectField name="stateCode" label="State" required options={STATE_OPTIONS} />
            <TextField name="district" label="District" required list="store-districts" />
            <datalist id="store-districts">
              {(stateCode ? DISTRICTS_BY_STATE[stateCode] : []).map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
            <TextField name="pincode" label="PIN code" inputMode="numeric" maxLength={6} />
          </div>
          <div className="grid gap-4 rounded-lg bg-ink-50 p-4 sm:grid-cols-2">
            <NumberField name="latitude" label="Latitude" required placeholder="22.805700" />
            <NumberField name="longitude" label="Longitude" required placeholder="86.158800" />
            <p className="text-sm text-ink-600 sm:col-span-2">
              At the store, use the device’s location. From a desk, right-click the spot in Google
              Maps and copy the coordinates it shows.
            </p>
            <div className="sm:col-span-2">
              <LocateButton />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="managerName" label="Manager" />
            <TextField
              name="managerPhone"
              label="Manager’s mobile"
              type="tel"
              inputMode="numeric"
            />
            <NumberField name="areaSqft" label="Area" suffix="sq ft" step="1" min={0} />
            <NumberField name="monthlyCapacityKg" label="Monthly capacity" suffix="kg" min={0} />
          </div>
          <TextareaField name="notes" label="Notes" rows={3} />
        </form>
      </FormProvider>
    </Sheet>
  );
}
