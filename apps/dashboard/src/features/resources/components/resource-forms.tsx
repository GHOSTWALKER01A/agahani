'use client';

import { useMemo } from 'react';
import { FormProvider, useForm, useWatch, type FieldValues } from 'react-hook-form';
import {
  CreateMarketPriceSchema,
  CreateProductSchema,
  CreateResourceTypeSchema,
  CreateStockMovementSchema,
  STOCK_DIRECTION,
  UpdateResourceTypeSchema,
  formatQty,
  humanize,
  type ResourceTypeItem,
  type StockMovementType,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { useProducts, useResourceTypes } from '@/features/resources/api/resources.queries';
import { useStoresLookup } from '@/features/stores/api/stores.queries';
import { applyServerErrors, toFormDefaults, zodFormResolver } from '@/core/utils/forms';
import { todayInput } from '@/core/utils/format';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import {
  DateField,
  NumberField,
  SelectField,
  SwitchField,
  TextField,
  TextareaField,
} from '@/shared/components/forms/fields';
import { FarmerPickerField, FpoPickerField } from '@/shared/components/forms/pickers';
import { writes } from '@/core/api/invalidation';

function SheetForm({
  id,
  open,
  onClose,
  title,
  description,
  submitLabel,
  pending,
  form,
  onSubmit,
  children,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  submitLabel: string;
  pending: boolean;
  form: ReturnType<typeof useForm<FieldValues>>;
  onSubmit: (v: FieldValues) => void;
  children: React.ReactNode;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} loading={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form id={id} onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {children}
        </form>
      </FormProvider>
    </Sheet>
  );
}

// ---------------- Product ----------------
/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
export function ProductForm(props: Parameters<typeof ProductFormBody>[0]) {
  return props.open ? <ProductFormBody {...props} /> : null;
}

function ProductFormBody({ open, onClose }: { open: boolean; onClose: () => void }) {
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateProductSchema),
    defaultValues: { isActive: true },
  });
  const save = useApiMutation((b: FieldValues) => api.post('/resources/products', b), {
    invalidate: writes.resources(),
    success: 'Product added',
    onSuccess: onClose,
    onError: (e) => applyServerErrors(e, form.setError),
  });
  return (
    <SheetForm
      id="product-form"
      open={open}
      onClose={onClose}
      title="Add product"
      description="A main product line, like Sattu or Makhana. Varieties and pack sizes are added as resource types under it."
      submitLabel="Add product"
      pending={save.isPending}
      form={form}
      onSubmit={(v) => save.mutate(v)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Name" required placeholder="Sattu" />
        <TextField name="nameHi" label="Name in Hindi" lang="hi" placeholder="सत्तू" />
        <TextField
          name="hsnCode"
          label="HSN code"
          inputMode="numeric"
          hint="Confirm with your CA"
        />
        <NumberField name="gstRatePct" label="GST rate" suffix="%" min={0} max={28} />
        <NumberField name="sortOrder" label="Display order" step="1" min={0} />
      </div>
      <TextareaField name="description" label="Description" rows={3} />
    </SheetForm>
  );
}

// ---------------- Resource type ----------------
/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
export function ResourceTypeForm(props: Parameters<typeof ResourceTypeFormBody>[0]) {
  return props.open ? <ResourceTypeFormBody {...props} /> : null;
}

function ResourceTypeFormBody({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: ResourceTypeItem | null;
}) {
  const { data: products } = useProducts();
  const defaults = useMemo<FieldValues>(
    () =>
      editing
        ? {
            ...toFormDefaults(editing as unknown as Record<string, unknown>),
            productId: editing.product.id,
          }
        : {
            stage: 'RAW',
            unit: 'KG',
            giIndication: 'NONE',
            isActive: true,
            requiredQuantity: '',
            reorderLevel: '',
          },
    [editing],
  );
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(
      editing ? UpdateResourceTypeSchema : CreateResourceTypeSchema,
    ),
    defaultValues: defaults,
  });
  const stage = useWatch({ control: form.control, name: 'stage' });
  const unit = useWatch({ control: form.control, name: 'unit' });

  const save = useApiMutation(
    (b: FieldValues) =>
      editing ? api.patch(`/resources/types/${editing.id}`, b) : api.post('/resources/types', b),
    {
      invalidate: writes.resources(),
      success: editing ? 'Resource type saved' : 'Resource type added',
      onSuccess: onClose,
      onError: (e) => applyServerErrors(e, form.setError),
    },
  );

  return (
    <SheetForm
      id="resource-type-form"
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.code}` : 'Add resource type'}
      description="A variety, grade or stage of a product that Agahani buys, mills or sells, with the quantity you need on hand."
      submitLabel={editing ? 'Save changes' : 'Add resource type'}
      pending={save.isPending}
      form={form}
      onSubmit={(v) => {
        // Strip read-only fields the edit defaults carried in.
        const {
          id: _i,
          code: _c,
          product: _p,
          currentStock: _s,
          shortfall: _sf,
          coveragePct: _cp,
          health: _h,
          avgCostInr: _a,
          latestPrice: _l,
          lastMovementAt: _m,
          ...body
        } = v;
        save.mutate(body);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="productId"
          label="Main product"
          required
          options={(products ?? []).map((p) => ({ value: p.id, label: p.name }))}
          disabled={!!editing}
        />
        <SelectField
          name="stage"
          label="Stage"
          required
          options={OPT.stage}
          placeholder={null}
          hint="Raw as bought, processed after milling, packed for sale"
        />
        <TextField
          name="name"
          label="Name"
          required
          placeholder="Katarni paddy (raw)"
          className="sm:col-span-2"
        />
        <TextField name="nameHi" label="Name in Hindi" lang="hi" />
        <TextField name="variety" label="Variety" placeholder="Katarni, MTU-7029…" />
        <TextField name="grade" label="Grade" placeholder="5 suta, FAQ…" />
        <SelectField name="unit" label="Stock unit" options={OPT.unit} placeholder={null} />
        {(stage === 'PACKED' || unit === 'PACKET' || unit === 'BAG') && (
          <NumberField
            name="packSizeKg"
            label="Pack size"
            suffix="kg"
            min={0.05}
            required={stage === 'PACKED'}
          />
        )}
      </div>
      <div className="grid gap-4 rounded-lg bg-ink-50 p-4 sm:grid-cols-2">
        <NumberField
          name="requiredQuantity"
          label="Required quantity"
          required
          suffix={humanize(unit)}
          min={0}
          hint="What you need on hand this cycle"
        />
        <NumberField
          name="reorderLevel"
          label="Reorder level"
          required
          suffix={humanize(unit)}
          min={0}
          hint="Below this, stock shows as low"
        />
        <NumberField
          name="standardCostInr"
          label="Standard cost"
          suffix={`₹/${humanize(unit)}`}
          min={0}
        />
        <NumberField
          name="sellingPriceInr"
          label="Selling price"
          suffix={`₹/${humanize(unit)}`}
          min={0}
        />
        <NumberField name="shelfLifeDays" label="Shelf life" suffix="days" step="1" min={1} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="giIndication"
          label="Geographical Indication"
          options={OPT.gi}
          placeholder={null}
          hint="GI names on packs need Authorised User registration"
        />
        <SwitchField
          name="isActive"
          label="Active"
          description="Inactive types are hidden from stock lists"
          className="pt-6"
        />
        <TextField
          name="agmarknetCommodity"
          label="Agmarknet commodity"
          placeholder="Bengal Gram(Gram)(Whole)"
          hint="Exact name, for automatic mandi prices"
        />
        <TextField name="agmarknetVariety" label="Agmarknet variety" />
      </div>
      <TextareaField
        name="qualitySpec"
        label="Quality specification"
        rows={2}
        placeholder="Moisture ≤ 12%, foreign matter ≤ 1%"
      />
    </SheetForm>
  );
}

// ---------------- Stock movement ----------------
const INWARD = new Set(
  Object.entries(STOCK_DIRECTION)
    .filter(([, d]) => d === 1)
    .map(([k]) => k),
);

/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
export function MovementForm(props: Parameters<typeof MovementFormBody>[0]) {
  return props.open ? <MovementFormBody {...props} /> : null;
}

function MovementFormBody({
  open,
  onClose,
  resourceTypeId,
}: {
  open: boolean;
  onClose: () => void;
  resourceTypeId?: string;
}) {
  const { data: types } = useResourceTypes();
  const { data: stores } = useStoresLookup();
  const defaults = useMemo(
    () => ({ resourceTypeId: resourceTypeId ?? '', type: 'INWARD_FPO', occurredAt: todayInput() }),
    [resourceTypeId],
  );
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateStockMovementSchema),
    defaultValues: defaults,
  });
  const typeId = useWatch({ control: form.control, name: 'resourceTypeId' });
  const kind = useWatch({ control: form.control, name: 'type' }) as StockMovementType;
  const qty = Number(useWatch({ control: form.control, name: 'quantity' })) || 0;
  const rt = types?.items.find((t) => t.id === typeId);
  const projected = rt ? rt.currentStock + (STOCK_DIRECTION[kind] ?? 1) * qty : null;

  const save = useApiMutation((b: FieldValues) => api.post('/resources/movements', b), {
    invalidate: writes.resources(),
    success: 'Stock movement recorded',
    onSuccess: onClose,
    onError: (e) => applyServerErrors(e, form.setError),
  });

  return (
    <SheetForm
      id="movement-form"
      open={open}
      onClose={onClose}
      title="Record stock movement"
      description="Every kilo in or out, so stock and average cost stay right."
      submitLabel="Record movement"
      pending={save.isPending}
      form={form}
      onSubmit={(v) => save.mutate(v)}
    >
      <SelectField
        name="resourceTypeId"
        label="Resource type"
        required
        options={(types?.items ?? []).map((t) => ({ value: t.id, label: `${t.code}: ${t.name}` }))}
        hint={rt ? `In stock now: ${formatQty(rt.currentStock, rt.unit)}` : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="type"
          label="Movement"
          required
          options={OPT.movement.map((o) => ({
            ...o,
            label: `${o.label} (${INWARD.has(o.value) ? 'adds' : 'removes'})`,
          }))}
          placeholder={null}
        />
        <NumberField
          name="quantity"
          label="Quantity"
          required
          suffix={rt ? humanize(rt.unit) : undefined}
          min={0}
          hint={
            projected !== null && qty > 0
              ? projected < 0
                ? 'More than is in stock'
                : `Stock after this: ${formatQty(projected, rt!.unit)}`
              : undefined
          }
        />
        {INWARD.has(kind) && (
          <NumberField
            name="unitCostInr"
            label="Cost per unit"
            suffix={rt ? `₹/${humanize(rt.unit)}` : '₹'}
            min={0}
            hint="Updates the weighted average cost"
          />
        )}
        <SelectField
          name="storeId"
          label="Location"
          options={(stores?.items ?? []).map((s) => ({ value: s.id, label: s.name }))}
          placeholder="Not specified"
        />
      </div>
      {kind === 'INWARD_FARMER' && (
        <FarmerPickerField name="sourceFarmerId" label="Bought from farmer" required />
      )}
      {kind === 'INWARD_FPO' && (
        <FpoPickerField name="sourceFpoId" label="Bought from FPO" required />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="batchCode" label="Batch code" placeholder="B2611-03" />
        <DateField
          name="millingDate"
          label="Milling date"
          required={kind === 'PROCESSING_OUTPUT'}
          max={todayInput()}
          hint="Printed large on the pack front"
        />
        <SelectField name="harvestSeason" label="Harvest season" options={OPT.season} />
        <DateField name="occurredAt" label="Date" max={todayInput()} />
        <TextField
          name="reference"
          label="Reference"
          placeholder="Invoice, weighbridge slip, POS bill"
          className="sm:col-span-2"
        />
      </div>
      <TextareaField name="notes" label="Notes" rows={2} />
    </SheetForm>
  );
}

// ---------------- Market price ----------------
/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
export function PriceForm(props: Parameters<typeof PriceFormBody>[0]) {
  return props.open ? <PriceFormBody {...props} /> : null;
}

function PriceFormBody({
  open,
  onClose,
  resourceTypeId,
}: {
  open: boolean;
  onClose: () => void;
  resourceTypeId?: string;
}) {
  const { data: types } = useResourceTypes();
  const defaults = useMemo(
    () => ({
      resourceTypeId: resourceTypeId ?? '',
      priceDate: todayInput(),
      source: 'MANDI_VISIT',
      stateCode: 'JH',
    }),
    [resourceTypeId],
  );
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateMarketPriceSchema),
    defaultValues: defaults,
  });
  const save = useApiMutation((b: FieldValues) => api.post('/resources/market-prices', b), {
    invalidate: writes.prices(),
    success: 'Price added',
    onSuccess: onClose,
    onError: (e) => applyServerErrors(e, form.setError),
  });
  return (
    <SheetForm
      id="price-form"
      open={open}
      onClose={onClose}
      title="Add mandi price"
      description="Prices are per quintal (100 kg), the way mandis and Agmarknet quote them."
      submitLabel="Add price"
      pending={save.isPending}
      form={form}
      onSubmit={(v) => save.mutate(v)}
    >
      <SelectField
        name="resourceTypeId"
        label="Resource type"
        required
        options={(types?.items ?? []).map((t) => ({ value: t.id, label: `${t.code}: ${t.name}` }))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="market" label="Market / mandi" required placeholder="Garhwa" />
        <TextField name="district" label="District" />
        <SelectField name="stateCode" label="State" required options={STATE_OPTIONS} />
        <DateField name="priceDate" label="Price date" required max={todayInput()} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <NumberField name="minPriceInr" label="Minimum" required suffix="₹/qtl" min={0} />
        <NumberField
          name="modalPriceInr"
          label="Modal"
          required
          suffix="₹/qtl"
          min={0}
          hint="Most common price"
        />
        <NumberField name="maxPriceInr" label="Maximum" required suffix="₹/qtl" min={0} />
      </div>
      <SelectField name="source" label="Source" options={OPT.priceSource} placeholder={null} />
      <TextareaField name="notes" label="Notes" rows={2} />
    </SheetForm>
  );
}
