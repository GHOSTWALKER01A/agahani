'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FormProvider, useForm, useFormState, useWatch, type FieldValues } from 'react-hook-form';
import { toast } from 'sonner';
import {
  CreateFpoSchema,
  DISTRICTS_BY_STATE,
  FPO_CLEARABLE_FIELDS,
  FPO_FORM_STEPS,
  STATE_NAME,
  UpdateFpoSchema,
  type CreateFpoData,
  type FpoDetail,
  type FpoListItem,
  type StateCode,
  type UpdateFpoData,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { useAssignableUsers } from '@/features/team/api/users.queries';
import { useResourceTypes } from '@/features/resources/api/resources.queries';
import {
  applyServerErrors,
  collectCleared,
  firstErrorPath,
  toFormDefaults,
  zodFormResolver,
} from '@/core/utils/forms';
import { COMMON_COMMODITIES, OPT, STATE_OPTIONS } from '@/core/utils/options';
import { Wizard } from '@/shared/components/forms/wizard';
import {
  ChipsField,
  DateField,
  NumberField,
  SelectField,
  SwitchField,
  TagsField,
  TextField,
  TextareaField,
} from '@/shared/components/forms/fields';
import { LocateButton } from '@/shared/components/forms/locate-button';
import { FieldGroup } from '@/shared/components/ui/field';
import { writes } from '@/core/api/invalidation';

const DEFAULTS = {
  legalForm: 'PRODUCER_COMPANY',
  eNamRegistered: false,
  operationalDistricts: [],
  primaryCommodities: [],
  resourceTypeIds: [],
  hasWarehouse: false,
  hasProcessingUnit: false,
  hasGradingSorting: false,
  hasColdStorage: false,
  hasCustomHiringCentre: false,
  hasTransport: false,
  giAuthorisedUser: false,
  partnershipStatus: 'PROSPECT',
};
const DATE_KEYS = ['registrationDate', 'mouSignedOn', 'mouValidTill'];

function editDefaults(f: FpoDetail): FieldValues {
  const {
    id: _i,
    code: _c,
    bankAccountLast4: _b,
    createdAt: _cr,
    updatedAt: _u,
    resourceTypes,
    relationshipManager: _rm,
    farmers: _f,
    totals: _t,
    ...rest
  } = f;
  return {
    ...DEFAULTS,
    ...toFormDefaults(rest as Record<string, unknown>, DATE_KEYS),
    resourceTypeIds: resourceTypes.map((r) => r.id),
  };
}

type FpoFormProps = { mode: 'create'; fpo?: undefined } | { mode: 'edit'; fpo: FpoDetail };

export function FpoForm({ mode, fpo }: FpoFormProps) {
  const router = useRouter();
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(mode === 'create' ? CreateFpoSchema : UpdateFpoSchema),
    defaultValues: mode === 'edit' && fpo ? editDefaults(fpo) : DEFAULTS,
    mode: 'onTouched',
  });
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  // RHF mutates the errors object in place, so a memo keyed on it never re-runs and the step
  // markers went stale. Deriving them each render is cheap (a handful of fields per step).
  const { errors } = useFormState({ control: form.control });
  const errorSteps = new Set(
    FPO_FORM_STEPS.flatMap((s, i) =>
      (s.fields as readonly string[]).some((f) => errors[f]) ? [i] : [],
    ),
  );

  const jumpToFirstError = () => {
    const path = firstErrorPath(form.formState.errors as Record<string, unknown>);
    if (!path) return;
    const idx = FPO_FORM_STEPS.findIndex((s) =>
      (s.fields as readonly string[]).includes(path.split('.')[0]!),
    );
    if (idx >= 0) setStep(idx);
    setTimeout(() => document.getElementById(path)?.focus(), 50);
  };
  const onServerError = (err: unknown) => {
    // Errors mapped onto fields are shown (and focused) there, so skip the generic toast.
    const mapped = applyServerErrors(err, form.setError);
    if (mapped) setTimeout(jumpToFirstError, 0);
    return mapped;
  };

  const create = useApiMutation((body: CreateFpoData) => api.post<FpoListItem>('/fpos', body), {
    invalidate: writes.fpo(),
    success: (f) => `${f.name} registered as ${f.code}`,
    onSuccess: (f) => router.push(`/fpos/${f.id}`),
    onError: onServerError,
  });
  const update = useApiMutation(
    ({ id, body }: { id: string; body: UpdateFpoData }) =>
      api.patch<FpoListItem>(`/fpos/${id}`, body),
    {
      invalidate: writes.fpo(),
      success: 'FPO saved',
      onSuccess: (f) => router.push(`/fpos/${f.id}`),
      onError: onServerError,
    },
  );

  const next = async () => {
    const ok = await form.trigger([...FPO_FORM_STEPS[step]!.fields]);
    if (!ok) return jumpToFirstError();
    setCompleted((c) => new Set(c).add(step));
    setStep((s) => Math.min(s + 1, FPO_FORM_STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onValid = (values: FieldValues) => {
    if (mode === 'create') return create.mutate(values as CreateFpoData);
    const clearFields = collectCleared(
      form.formState.dirtyFields as Record<string, unknown>,
      form.getValues(),
      FPO_CLEARABLE_FIELDS,
    );
    update.mutate({
      id: fpo.id,
      body: {
        ...(values as UpdateFpoData),
        clearFields: clearFields as UpdateFpoData['clearFields'],
      },
    });
  };

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onValid, () => {
          toast.error('Some fields need attention');
          jumpToFirstError();
        })}
        noValidate
      >
        <Wizard
          steps={FPO_FORM_STEPS}
          current={step}
          completed={completed}
          errorSteps={errorSteps}
          onJump={setStep}
          onBack={() => setStep((s) => Math.max(0, s - 1))}
          onNext={next}
          submitLabel={mode === 'create' ? 'Register FPO' : 'Save changes'}
          submitting={create.isPending || update.isPending}
          aside={<Summary />}
        >
          {step === 0 && <IdentityStep />}
          {step === 1 && <CoverageStep />}
          {step === 2 && <LeadershipStep />}
          {step === 3 && <MembersStep />}
          {step === 4 && <SupplyStep />}
          {step === 5 && <PartnershipStep bankLast4={fpo?.bankAccountLast4 ?? null} />}
        </Wizard>
      </form>
    </FormProvider>
  );
}

function Summary() {
  const v = useWatch() as FieldValues;
  return (
    <div className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
      <p className="font-medium text-ink-900">{v.name || 'New FPO'}</p>
      <p className="text-ink-500">
        {[v.block, v.district, v.stateCode && STATE_NAME[v.stateCode as StateCode]]
          .filter(Boolean)
          .join(', ') || 'Location not set'}
      </p>
      {Number(v.totalMembers) > 0 && (
        <p className="mt-2 text-ink-700">
          {Number(v.totalMembers).toLocaleString('en-IN')} members
        </p>
      )}
    </div>
  );
}

function IdentityStep() {
  const legalForm = useWatch({ name: 'legalForm' });
  return (
    <>
      <FieldGroup title="Name and legal form">
        <TextField
          name="name"
          label="Registered name"
          required
          className="sm:col-span-2"
          placeholder="Garhwa Kisan Producer Company Ltd"
        />
        <TextField name="shortName" label="Short name" placeholder="GKPCL" />
        <SelectField
          name="legalForm"
          label="Legal form"
          required
          options={OPT.legalForm}
          placeholder={null}
        />
      </FieldGroup>
      <FieldGroup title="Registration">
        {legalForm === 'PRODUCER_COMPANY' ? (
          <TextField
            name="cin"
            label="CIN"
            maxLength={21}
            hint="21 characters, from the MCA certificate"
          />
        ) : (
          <TextField name="registrationNumber" label="Registration number" />
        )}
        <DateField name="registrationDate" label="Registered on" />
        <TextField name="pan" label="PAN" maxLength={10} />
        <TextField name="gstin" label="GSTIN" maxLength={15} />
        <TextField
          name="fssaiLicenseNo"
          label="FSSAI licence number"
          maxLength={14}
          hint="Needed if they process or pack food"
        />
        <SwitchField name="eNamRegistered" label="Registered on e-NAM" className="pt-7" />
      </FieldGroup>
      <FieldGroup title="Promotion">
        <SelectField name="promotionScheme" label="Promoting scheme" options={OPT.promotion} />
        <TextField name="promotingInstitution" label="Promoting institution or CBBO" />
      </FieldGroup>
    </>
  );
}

function CoverageStep() {
  const stateCode = useWatch({ name: 'stateCode' }) as StateCode | undefined;
  const districts = stateCode ? DISTRICTS_BY_STATE[stateCode] : [];
  return (
    <>
      <FieldGroup title="Registered office">
        <TextField name="addressLine" label="Address" className="sm:col-span-2" />
        <TextField name="villageOrTown" label="Village or town" />
        <TextField name="block" label="Block / tehsil" required />
        <SelectField name="stateCode" label="State" required options={STATE_OPTIONS} />
        <TextField name="district" label="District" required list="fpo-district-options" />
        <datalist id="fpo-district-options">
          {districts.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
        <TextField name="pincode" label="PIN code" inputMode="numeric" maxLength={6} />
      </FieldGroup>
      <FieldGroup title="Map location" description="Shows the FPO on the home map.">
        <NumberField name="latitude" label="Latitude" />
        <NumberField name="longitude" label="Longitude" />
        <div className="sm:col-span-2">
          <LocateButton />
        </div>
      </FieldGroup>
      <FieldGroup title="Catchment">
        <NumberField name="villagesCovered" label="Villages covered" step="1" min={0} />
        <TagsField
          name="operationalDistricts"
          label="Districts they work in"
          suggestions={districts}
        />
      </FieldGroup>
    </>
  );
}

function LeadershipStep() {
  return (
    <>
      <FieldGroup title="Chairperson">
        <TextField name="chairpersonName" label="Name" required />
        <TextField name="chairpersonPhone" label="Mobile" required type="tel" inputMode="numeric" />
      </FieldGroup>
      <FieldGroup title="CEO and office">
        <TextField name="ceoName" label="CEO name" />
        <TextField name="ceoPhone" label="CEO mobile" type="tel" inputMode="numeric" />
        <TextField name="contactEmail" label="Office email" type="email" />
      </FieldGroup>
      <FieldGroup title="Board">
        <NumberField
          name="boardSize"
          label="Directors on the board"
          step="1"
          min={1}
          hint="Producer companies have 5 to 15"
        />
        <NumberField name="womenDirectors" label="Women directors" step="1" min={0} />
      </FieldGroup>
    </>
  );
}

function MembersStep() {
  const total = Number(useWatch({ name: 'totalMembers' })) || 0;
  const women = Number(useWatch({ name: 'womenMembers' })) || 0;
  return (
    <>
      <FieldGroup title="Members">
        <NumberField name="totalMembers" label="Shareholder members" required step="1" min={1} />
        <NumberField
          name="womenMembers"
          label="Women members"
          step="1"
          min={0}
          hint={
            total > 0 && women > 0 ? `${Math.round((women / total) * 100)}% of members` : undefined
          }
        />
        <NumberField
          name="smallMarginalMembers"
          label="Small and marginal farmers"
          step="1"
          min={0}
        />
      </FieldGroup>
      <FieldGroup title="Capital and turnover">
        <NumberField name="authorisedCapitalInr" label="Authorised capital" suffix="₹" min={0} />
        <NumberField name="paidUpCapitalInr" label="Paid-up capital" suffix="₹" min={0} />
        <NumberField
          name="lastFyTurnoverInr"
          label="Last financial year’s turnover"
          suffix="₹"
          min={0}
        />
      </FieldGroup>
    </>
  );
}

function SupplyStep() {
  const { data } = useResourceTypes({ stage: 'RAW' });
  const warehouse = useWatch({ name: 'hasWarehouse' });
  const processing = useWatch({ name: 'hasProcessingUnit' });
  return (
    <>
      <FieldGroup title="What they grow and can supply">
        <TagsField
          name="primaryCommodities"
          label="Main commodities"
          required
          suggestions={COMMON_COMMODITIES}
          className="sm:col-span-2"
        />
        <ChipsField
          name="resourceTypeIds"
          label="Agahani resource types they can supply"
          options={(data?.items ?? []).map((t) => ({ value: t.id, label: t.name }))}
          className="sm:col-span-2"
          hint="Links the FPO to the Resource audit"
        />
        <NumberField
          name="annualSupplyCapacityQuintal"
          label="Supply capacity per year"
          suffix="qtl"
          min={0}
        />
      </FieldGroup>
      <FieldGroup title="Infrastructure">
        <SwitchField name="hasWarehouse" label="Warehouse" />
        {warehouse ? (
          <NumberField
            name="warehouseCapacityMt"
            label="Warehouse capacity"
            suffix="tonnes"
            min={0}
          />
        ) : (
          <span />
        )}
        <SwitchField name="hasProcessingUnit" label="Processing unit" />
        {processing ? (
          <TextField
            name="processingDetails"
            label="What they process"
            placeholder="Dal mill, rice huller…"
          />
        ) : (
          <span />
        )}
        <SwitchField name="hasGradingSorting" label="Grading and sorting" />
        <SwitchField name="hasColdStorage" label="Cold storage" />
        <SwitchField name="hasCustomHiringCentre" label="Custom hiring centre" />
        <SwitchField name="hasTransport" label="Own transport" />
      </FieldGroup>
    </>
  );
}

function PartnershipStep({ bankLast4 }: { bankLast4: string | null }) {
  const { data: users } = useAssignableUsers();
  const gi = useWatch({ name: 'giAuthorisedUser' });
  const status = useWatch({ name: 'partnershipStatus' });
  return (
    <>
      <FieldGroup title="Partnership with Agahani">
        <SelectField
          name="partnershipStatus"
          label="Stage"
          options={OPT.partnership}
          placeholder={null}
        />
        <SelectField
          name="relationshipManagerId"
          label="Relationship manager"
          options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))}
        />
        <DateField
          name="mouSignedOn"
          label="MoU signed on"
          required={status === 'MOU_SIGNED' || status === 'ACTIVE'}
        />
        <DateField name="mouValidTill" label="MoU valid until" />
        <SelectField
          name="qualityRating"
          label="Quality rating"
          options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} of 5` }))}
          hint="From sampling and past lots"
        />
      </FieldGroup>
      <FieldGroup title="Geographical Indication">
        <SwitchField
          name="giAuthorisedUser"
          label="Registered GI Authorised User"
          description="Katarni rice or Mithila makhana"
        />
        {gi && (
          <TextField name="giRegistrationNo" label="Authorised User registration number" required />
        )}
      </FieldGroup>
      <FieldGroup
        title="Bank account"
        description="Stored encrypted; only the last 4 digits are shown afterwards."
      >
        <TextField name="bankName" label="Bank" />
        <TextField name="bankIfsc" label="IFSC" maxLength={11} />
        <TextField
          name="bankAccountNumber"
          label="Account number"
          inputMode="numeric"
          autoComplete="off"
          hint={bankLast4 ? `Leave blank to keep the account ending ${bankLast4}` : undefined}
        />
      </FieldGroup>
      <FieldGroup title="Notes">
        <TextareaField
          name="notes"
          label="Notes"
          rows={4}
          className="sm:col-span-2"
          placeholder="Sampling results, price expectations, people to meet…"
        />
      </FieldGroup>
    </>
  );
}
