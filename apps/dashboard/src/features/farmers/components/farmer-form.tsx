'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useFormState,
  useWatch,
  type FieldValues,
} from 'react-hook-form';
import { toast } from 'sonner';
import { useHydrated } from '@/core/hooks/use-hydrated';
import { Crosshair, Plus, Trash } from 'lucide-react';
import {
  CreateFarmerSchema,
  DISTRICTS_BY_STATE,
  FARMER_CLEARABLE_FIELDS,
  FARMER_FORM_STEPS,
  PHONE_OWNERS,
  STATE_NAME,
  UpdateFarmerSchema,
  formatNumber,
  humanize,
  landholdingClassFromAcres,
  type CreateFarmerData,
  type FarmerDetail,
  type FarmerListItem,
  type StateCode,
  type UpdateFarmerData,
} from '@agahani/shared';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';
import { useResourceTypes } from '@/features/resources/api/resources.queries';
import {
  applyServerErrors,
  collectCleared,
  firstErrorPath,
  toFormDefaults,
  zodFormResolver,
} from '@/core/utils/forms';
import { COMMON_CROPS, OPT, STATE_OPTIONS } from '@/core/utils/options';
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
  errorAt,
} from '@/shared/components/forms/fields';
import { FpoPickerField, type PickedEntity } from '@/shared/components/forms/pickers';
import { FieldGroup } from '@/shared/components/ui/field';
import { Button } from '@/shared/components/ui/button';
import { DetailList } from '@/shared/components/ui/misc';
import { writes } from '@/core/api/invalidation';

const DRAFT_KEY = 'agahani:farmer-draft:v1';
/** Identity, bank and payment fields: never written to the browser draft. */
const SENSITIVE = new Set([
  'aadhaarLast4',
  'pan',
  'bankAccountHolder',
  'bankName',
  'bankIfsc',
  'bankAccountNumber',
  'upiId',
  'consentGiven',
]);

/** Drops every sensitive key so drafts in localStorage only ever hold non-identifying fields. */
function stripSensitive(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([k]) => !SENSITIVE.has(k)));
}

const CREATE_DEFAULTS = {
  preferredLanguage: 'HINDI',
  whatsappAvailable: false,
  kccHolder: false,
  ownsTractor: false,
  ownsSmartphone: false,
  hasOutstandingLoan: false,
  giAuthorisedUser: false,
  irrigationSources: [],
  schemes: [],
  crops: [],
  tags: [],
  status: 'ONBOARDED',
  onboardingSource: 'FIELD_VISIT',
  consentMethod: 'WRITTEN_FORM',
  farmingPractice: 'CONVENTIONAL',
  consentGiven: false,
};

function editDefaults(f: FarmerDetail): FieldValues {
  const {
    id: _id,
    code: _c,
    landholdingClass: _l,
    bankAccountLast4: _b,
    consentAt: _ca,
    createdAt: _cr,
    updatedAt: _u,
    fpo: _f,
    onboardedBy: _o,
    recentRequests: _r,
    recentAssistance: _a,
    totals: _t,
    crops,
    ...rest
  } = f;
  return {
    ...CREATE_DEFAULTS,
    ...toFormDefaults(rest as Record<string, unknown>, ['dateOfBirth']),
    crops: crops.map(({ id: _cid, resourceType: _rt, ...c }) =>
      toFormDefaults(c as Record<string, unknown>),
    ),
  };
}

type FarmerDraft = { savedAt: number; values: FieldValues };

/** The draft saved by an earlier visit, minus anything sensitive. Browser-only. */
function readStoredDraft(): FarmerDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FarmerDraft;
    return { savedAt: parsed.savedAt, values: stripSensitive(parsed.values ?? {}) };
  } catch {
    return null; // unreadable draft
  }
}

/** Drafts written by older versions may still hold bank details: rewrite them cleaned. */
function scrubStoredDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as FarmerDraft;
    const values = stripSensitive(parsed.values ?? {});
    if (Object.keys(values).length !== Object.keys(parsed.values ?? {}).length) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: parsed.savedAt, values }));
    }
  } catch {
    /* unreadable or blocked storage */
  }
}

type FarmerFormProps =
  { mode: 'create'; farmer?: undefined } | { mode: 'edit'; farmer: FarmerDetail };

export function FarmerForm({ mode, farmer }: FarmerFormProps) {
  const router = useRouter();
  const schema = mode === 'create' ? CreateFarmerSchema : UpdateFarmerSchema;
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(schema),
    defaultValues: mode === 'edit' && farmer ? editDefaults(farmer) : CREATE_DEFAULTS,
    mode: 'onTouched',
  });
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  // The draft found when the form opened (not a live view: autosave must not raise the banner).
  const [draft, setDraft] = useState<FarmerDraft | null>(() =>
    mode === 'create' ? readStoredDraft() : null,
  );
  // The server render has no localStorage, so only show the banner once hydrated.
  const hydrated = useHydrated();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fpoInitial = useMemo<PickedEntity | null>(
    () => (farmer?.fpo ? { id: farmer.fpo.id, label: farmer.fpo.name } : null),
    [farmer],
  );

  // ---- draft autosave (create only) ----
  useEffect(() => {
    if (mode === 'create') scrubStoredDraft();
  }, [mode]);
  useEffect(() => {
    if (mode !== 'create') return;
    // subscribe (not watch): it doesn't re-render the form on every keystroke and is safe under
    // the React Compiler.
    const unsubscribe = form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          const safe = stripSensitive(values);
          try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), values: safe }));
          } catch {
            /* storage full or blocked */
          }
        }, 800);
      },
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, [form, mode]);

  const clearDraft = () => {
    clearTimeout(timer.current);
    localStorage.removeItem(DRAFT_KEY);
  };

  // RHF mutates the errors object in place, so a memo keyed on it never re-runs and the step
  // markers went stale. Deriving them each render is cheap (a handful of fields per step).
  const { errors } = useFormState({ control: form.control });
  const errorSteps = new Set(
    FARMER_FORM_STEPS.flatMap((s, i) =>
      (s.fields as readonly string[]).some((f) => errors[f]) ? [i] : [],
    ),
  );

  const jumpToFirstError = () => {
    const path = firstErrorPath(form.formState.errors as Record<string, unknown>);
    if (!path) return;
    const top = path.split('.')[0]!;
    const idx = FARMER_FORM_STEPS.findIndex((s) => (s.fields as readonly string[]).includes(top));
    if (idx >= 0) setStep(idx);
    setTimeout(() => document.getElementById(path)?.focus(), 50);
  };

  const next = async () => {
    const ok = await form.trigger([...FARMER_FORM_STEPS[step]!.fields]);
    if (!ok) return jumpToFirstError();
    setCompleted((c) => new Set(c).add(step));
    setStep((s) => Math.min(s + 1, FARMER_FORM_STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onServerError = (err: Parameters<typeof applyServerErrors>[0]) => {
    // Errors mapped onto fields are shown (and focused) there, so skip the generic toast.
    const mapped = applyServerErrors(err, form.setError);
    if (mapped) setTimeout(jumpToFirstError, 0);
    return mapped;
  };

  const create = useApiMutation(
    (body: CreateFarmerData) => api.post<FarmerListItem>('/farmers', body),
    {
      invalidate: writes.farmer(),
      success: (f) => `${f.firstName} added as ${f.code}`,
      onSuccess: (f) => {
        clearDraft();
        router.push(`/farmers/${f.id}`);
      },
      onError: onServerError,
    },
  );
  const update = useApiMutation(
    ({ id, body }: { id: string; body: UpdateFarmerData }) =>
      api.patch<FarmerListItem>(`/farmers/${id}`, body),
    {
      invalidate: writes.farmer(),
      success: 'Farmer profile saved',
      onSuccess: (f) => router.push(`/farmers/${f.id}`),
      onError: onServerError,
    },
  );

  const onValid = (values: FieldValues) => {
    if (mode === 'create') return create.mutate(values as CreateFarmerData);
    const clearFields = collectCleared(
      form.formState.dirtyFields as Record<string, unknown>,
      form.getValues(),
      FARMER_CLEARABLE_FIELDS,
    );
    update.mutate({
      id: farmer.id,
      body: {
        ...(values as UpdateFarmerData),
        clearFields: clearFields as UpdateFarmerData['clearFields'],
      },
    });
  };
  const onInvalid = () => {
    toast.error('Some fields need attention');
    jumpToFirstError();
  };

  return (
    <FormProvider {...form}>
      {hydrated && draft && mode === 'create' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-haldi-200 bg-haldi-50 px-4 py-3 text-sm">
          <p>
            You have an unsaved farmer draft from{' '}
            {new Date(draft.savedAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            . Aadhaar, PAN, bank and UPI details are never kept in drafts.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => (clearDraft(), setDraft(null))}>
              Discard draft
            </Button>
            <Button
              size="sm"
              onClick={() => (form.reset({ ...CREATE_DEFAULTS, ...draft.values }), setDraft(null))}
            >
              Restore draft
            </Button>
          </div>
        </div>
      )}
      <form onSubmit={form.handleSubmit(onValid, onInvalid)} noValidate>
        <Wizard
          steps={FARMER_FORM_STEPS}
          current={step}
          completed={completed}
          errorSteps={errorSteps}
          onJump={setStep}
          onBack={() => setStep((s) => Math.max(0, s - 1))}
          onNext={next}
          submitLabel={mode === 'create' ? 'Save farmer' : 'Save changes'}
          submitting={create.isPending || update.isPending}
          aside={<LiveSummary />}
        >
          {step === 0 && <PersonalStep />}
          {step === 1 && <LocationStep />}
          {step === 2 && <LandStep />}
          {step === 3 && <CropsStep />}
          {step === 4 && <FinanceStep bankLast4={farmer?.bankAccountLast4 ?? null} />}
          {step === 5 && <RelationshipStep mode={mode} fpoInitial={fpoInitial} />}
        </Wizard>
      </form>
    </FormProvider>
  );
}

function LiveSummary() {
  const v = useWatch() as FieldValues;
  const land = Number(v.totalLandAcres);
  return (
    <div className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
      <p className="font-medium text-ink-900">
        {[v.firstName, v.lastName].filter(Boolean).join(' ') || 'New farmer'}
      </p>
      <p className="text-ink-500">
        {[v.village, v.district, v.stateCode && STATE_NAME[v.stateCode as StateCode]]
          .filter(Boolean)
          .join(', ') || 'Location not set'}
      </p>
      {land > 0 && (
        <p className="mt-2 text-ink-700">
          {formatNumber(land)} acres, {humanize(landholdingClassFromAcres(land)).toLowerCase()}{' '}
          farmer
        </p>
      )}
      {Array.isArray(v.crops) && v.crops.length > 0 && (
        <p className="text-ink-700">
          {v.crops.length} crop{v.crops.length === 1 ? '' : 's'} recorded
        </p>
      )}
    </div>
  );
}

function PersonalStep() {
  return (
    <>
      <FieldGroup title="Name">
        <TextField name="firstName" label="First name" required autoComplete="off" />
        <TextField name="lastName" label="Last name / surname" />
        <TextField
          name="fatherOrSpouseName"
          label="Father’s or spouse’s name"
          hint="As written on land records"
        />
        <SelectField name="gender" label="Gender" required options={OPT.gender} />
        <DateField name="dateOfBirth" label="Date of birth" hint="Approximate is fine" />
        <NumberField name="householdSize" label="People in household" step="1" min={1} />
      </FieldGroup>
      <FieldGroup title="Contact">
        <TextField
          name="phone"
          label="Mobile number"
          required
          type="tel"
          inputMode="numeric"
          placeholder="98765 43210"
          hint="10 digits; shared family phones allowed"
        />
        <SelectField
          name="phoneOwner"
          label="Whose phone is this"
          options={PHONE_OWNERS.map((o) => ({ value: o, label: humanize(o) }))}
          placeholder={null}
        />
        <TextField name="alternatePhone" label="Alternate mobile" type="tel" inputMode="numeric" />
        <TextField name="email" label="Email" type="email" />
        <SelectField
          name="preferredLanguage"
          label="Preferred language"
          options={OPT.language}
          placeholder={null}
        />
        <SwitchField
          name="whatsappAvailable"
          label="Uses WhatsApp on this number"
          className="sm:col-span-2"
        />
      </FieldGroup>
      <FieldGroup title="Background">
        <SelectField name="educationLevel" label="Education" options={OPT.education} />
        <SelectField
          name="socialCategory"
          label="Social category"
          options={OPT.social}
          hint="Optional. Only where a scheme’s eligibility needs it."
        />
      </FieldGroup>
    </>
  );
}

function LocationStep() {
  const { setValue, control } = useFormContext();
  const stateCode = useWatch({ control, name: 'stateCode' }) as StateCode | undefined;
  const [locating, setLocating] = useState(false);
  const districts = stateCode ? DISTRICTS_BY_STATE[stateCode] : [];

  const locate = () => {
    if (!navigator.geolocation) return toast.error('This device cannot share its location');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('latitude', Number(pos.coords.latitude.toFixed(6)), {
          shouldDirty: true,
          shouldValidate: true,
        });
        setValue('longitude', Number(pos.coords.longitude.toFixed(6)), {
          shouldDirty: true,
          shouldValidate: true,
        });
        toast.success(`Location captured (within about ${Math.round(pos.coords.accuracy)} m)`);
        setLocating(false);
      },
      (err) => {
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied'
            : 'Could not get the location. Try again outdoors.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  return (
    <>
      <FieldGroup title="Address">
        <TextField name="village" label="Village" required />
        <TextField name="gramPanchayat" label="Gram panchayat" />
        <TextField name="block" label="Block / tehsil" required />
        <SelectField name="stateCode" label="State" required options={STATE_OPTIONS} />
        <TextField
          name="district"
          label="District"
          required
          list="district-options"
          hint={
            stateCode
              ? 'Pick from the list or type a new district'
              : 'Choose the state first for suggestions'
          }
        />
        <datalist id="district-options">
          {districts.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
        <TextField name="pincode" label="PIN code" inputMode="numeric" maxLength={6} />
      </FieldGroup>
      <FieldGroup
        title="Farm location"
        description="Places the farmer on the map. Capture it standing at the farm or homestead."
      >
        <NumberField name="latitude" label="Latitude" placeholder="24.159400" />
        <NumberField name="longitude" label="Longitude" placeholder="83.807000" />
        <div className="sm:col-span-2">
          <Button variant="secondary" onClick={locate} loading={locating}>
            <Crosshair className="size-4" aria-hidden />
            Use this device’s location
          </Button>
        </div>
      </FieldGroup>
    </>
  );
}

function LandStep() {
  const { control } = useFormContext();
  const practice = useWatch({ control, name: 'farmingPractice' });
  const total = Number(useWatch({ control, name: 'totalLandAcres' }));
  return (
    <>
      <FieldGroup title="Landholding">
        <NumberField
          name="totalLandAcres"
          label="Total land"
          required
          suffix="acres"
          min={0}
          hint={
            total > 0
              ? `${humanize(landholdingClassFromAcres(total))} farmer (1 hectare = 2.47 acres)`
              : '1 hectare = 2.47 acres'
          }
        />
        <NumberField name="cultivableLandAcres" label="Cultivable land" suffix="acres" min={0} />
        <NumberField name="irrigatedLandAcres" label="Irrigated land" suffix="acres" min={0} />
        <SelectField name="landOwnership" label="Ownership" required options={OPT.ownership} />
        <TextField
          name="khasraNumbers"
          label="Khasra / plot numbers"
          hint="Separate several with commas"
          className="sm:col-span-2"
        />
      </FieldGroup>
      <FieldGroup title="Soil and water">
        <SelectField name="soilType" label="Soil type" options={OPT.soil} />
        <TextField name="soilHealthCardNo" label="Soil Health Card number" />
        <ChipsField
          name="irrigationSources"
          label="Irrigation sources"
          options={OPT.irrigation}
          className="sm:col-span-2"
        />
      </FieldGroup>
      <FieldGroup title="Farming practice">
        <SelectField
          name="farmingPractice"
          label="Practice"
          options={OPT.practice}
          placeholder={null}
          hint="“Organic” may only be claimed on packs with certification under FSSAI rules"
        />
        {practice === 'ORGANIC_CERTIFIED' && (
          <TextField name="organicCertificationBody" label="Certifying body" required />
        )}
      </FieldGroup>
    </>
  );
}

function CropsStep() {
  const { control } = useFormContext();
  const { errors } = useFormState({ control, name: 'crops' });
  const { fields, append, remove } = useFieldArray({ control, name: 'crops' });
  const crops =
    (useWatch({ control, name: 'crops' }) as { season?: string; areaAcres?: unknown }[]) ?? [];
  const total = Number(useWatch({ control, name: 'totalLandAcres' })) || 0;
  const { data: types } = useResourceTypes({ stage: 'RAW' });
  const typeOptions = (types?.items ?? []).map((t) => ({
    value: t.id,
    label: `${t.code}: ${t.name}`,
  }));
  const bySeason = crops.reduce<Record<string, number>>(
    (acc, c) =>
      c.season ? { ...acc, [c.season]: (acc[c.season] ?? 0) + (Number(c.areaAcres) || 0) } : acc,
    {},
  );
  const cropsError = errorAt(errors, 'crops');

  return (
    <>
      {Object.keys(bySeason).length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm" aria-label="Area planted per season">
          {Object.entries(bySeason).map(([season, area]) => (
            <li
              key={season}
              className={
                area > total + 0.001 && total > 0
                  ? 'rounded-full bg-sindoor-50 px-3 py-1 text-sindoor-700'
                  : 'rounded-full bg-ink-100 px-3 py-1 text-ink-700'
              }
            >
              {humanize(season)}: {formatNumber(area)} of {formatNumber(total)} acres
            </li>
          ))}
        </ul>
      )}
      {cropsError && (
        <p role="alert" className="text-sm text-sindoor-700">
          {cropsError}
        </p>
      )}
      <datalist id="crop-options">
        {COMMON_CROPS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {fields.length === 0 && (
        <p className="rounded-lg border border-dashed border-ink-300 px-4 py-6 text-center text-sm text-ink-600">
          No crops yet. Add each crop the farmer grows, season by season.
        </p>
      )}

      <ol className="space-y-4">
        {fields.map((f, i) => (
          <li key={f.id} className="rounded-lg border border-ink-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-medium text-ink-900">Crop {i + 1}</p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => remove(i)}
                aria-label={`Remove crop ${i + 1}`}
              >
                <Trash className="size-4" aria-hidden /> Remove
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <TextField name={`crops.${i}.cropName`} label="Crop" required list="crop-options" />
              <TextField name={`crops.${i}.variety`} label="Variety" />
              <SelectField
                name={`crops.${i}.season`}
                label="Season"
                required
                options={OPT.season}
              />
              <NumberField
                name={`crops.${i}.areaAcres`}
                label="Area"
                required
                suffix="acres"
                min={0}
              />
              <NumberField
                name={`crops.${i}.expectedYieldQuintal`}
                label="Expected yield"
                suffix="qtl"
                min={0}
              />
              <NumberField
                name={`crops.${i}.lastSeasonYieldQuintal`}
                label="Last season’s yield"
                suffix="qtl"
                min={0}
              />
              <NumberField
                name={`crops.${i}.marketableSurplusQuintal`}
                label="Surplus to sell"
                suffix="qtl"
                min={0}
                hint="After household use"
              />
              <SelectField
                name={`crops.${i}.resourceTypeId`}
                label="Agahani resource type"
                options={typeOptions}
                placeholder="Not something we buy"
                className="lg:col-span-2"
              />
            </div>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        onClick={() => append({ cropName: '', season: '', areaAcres: '' })}
      >
        <Plus className="size-4" aria-hidden /> Add crop
      </Button>
    </>
  );
}

function FinanceStep({ bankLast4 }: { bankLast4: string | null }) {
  const kcc = useWatch({ name: 'kccHolder' });
  return (
    <>
      <FieldGroup title="Livestock and equipment">
        <NumberField name="livestockCattle" label="Cows / bullocks" step="1" min={0} />
        <NumberField name="livestockBuffalo" label="Buffaloes" step="1" min={0} />
        <NumberField name="livestockGoatSheep" label="Goats / sheep" step="1" min={0} />
        <NumberField name="livestockPoultry" label="Poultry" step="1" min={0} />
        <NumberField name="storageCapacityQuintal" label="Home storage" suffix="qtl" min={0} />
        <div className="flex flex-col gap-3 pt-1">
          <SwitchField name="ownsTractor" label="Owns a tractor" />
          <SwitchField name="ownsSmartphone" label="Has a smartphone" />
        </div>
      </FieldGroup>
      <FieldGroup title="Income and schemes">
        <SelectField name="annualFarmIncomeBand" label="Annual farm income" options={OPT.income} />
        <SwitchField
          name="hasOutstandingLoan"
          label="Has an outstanding farm loan"
          className="pt-7"
        />
        <ChipsField
          name="schemes"
          label="Enrolled government schemes"
          options={OPT.scheme}
          className="sm:col-span-2"
        />
      </FieldGroup>
      <FieldGroup
        title="Identity"
        description="Only the last 4 Aadhaar digits are stored. Never record the full Aadhaar number."
      >
        <TextField
          name="aadhaarLast4"
          label="Aadhaar, last 4 digits"
          inputMode="numeric"
          maxLength={4}
        />
        <TextField name="pmKisanId" label="PM-KISAN registration number" />
        <TextField name="pan" label="PAN" hint="Needed only for larger payments" maxLength={10} />
        <div className="flex flex-col gap-3 pt-1">
          <SwitchField name="kccHolder" label="Has a Kisan Credit Card" />
        </div>
        {kcc && <NumberField name="kccLimitInr" label="KCC limit" suffix="₹" min={0} />}
      </FieldGroup>
      <FieldGroup
        title="Bank and payments"
        description="The account number is encrypted. Afterwards only its last 4 digits are shown."
      >
        <TextField name="bankAccountHolder" label="Account holder’s name" />
        <TextField name="bankName" label="Bank" />
        <TextField name="bankIfsc" label="IFSC" maxLength={11} placeholder="SBIN0001234" />
        <TextField
          name="bankAccountNumber"
          label="Account number"
          inputMode="numeric"
          autoComplete="off"
          hint={bankLast4 ? `Leave blank to keep the account ending ${bankLast4}` : undefined}
        />
        <TextField name="upiId" label="UPI ID" placeholder="name@bank" />
      </FieldGroup>
    </>
  );
}

function RelationshipStep({
  mode,
  fpoInitial,
}: {
  mode: 'create' | 'edit';
  fpoInitial: PickedEntity | null;
}) {
  const { register, control } = useFormContext();
  const { errors } = useFormState({ control, name: 'consentGiven' });
  const v = useWatch({ control }) as FieldValues;
  const consentError = errorAt(errors, 'consentGiven');
  return (
    <>
      <FieldGroup title="FPO membership">
        <FpoPickerField
          name="fpoId"
          label="FPO"
          initial={fpoInitial}
          hint="Leave empty if the farmer is not in an FPO"
          className="sm:col-span-2"
        />
        <TextField name="fpoMembershipNo" label="Membership / folio number" />
        <NumberField name="fpoShares" label="Shares held" step="1" min={0} />
      </FieldGroup>
      <FieldGroup
        title="Geographical Indication"
        description="For Katarni rice and Mithila makhana, GI claims need the grower to be a registered Authorised User."
      >
        <SwitchField name="giAuthorisedUser" label="Registered GI Authorised User" />
        {v.giAuthorisedUser && (
          <TextField name="giRegistrationNo" label="Authorised User registration number" required />
        )}
      </FieldGroup>
      <FieldGroup title="Relationship with Agahani">
        <SelectField name="status" label="Status" options={OPT.farmerStatus} placeholder={null} />
        <SelectField
          name="onboardingSource"
          label="How we met"
          options={OPT.onboarding}
          placeholder={null}
        />
        <TagsField
          name="tags"
          label="Tags"
          placeholder="e.g. lead farmer, sampling batch 1"
          className="sm:col-span-2"
        />
        <TextareaField name="notes" label="Notes" rows={3} className="sm:col-span-2" />
      </FieldGroup>

      {mode === 'create' && (
        <fieldset className="rounded-lg border border-neel-200 bg-neel-50/60 p-4">
          <legend className="px-1 text-[15px] font-semibold text-neel-900">Consent</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              name="consentMethod"
              label="How consent was taken"
              options={OPT.consent}
              placeholder={null}
            />
          </div>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              id="consentGiven"
              className="mt-0.5 size-4 accent-neel-900"
              {...register('consentGiven')}
              aria-invalid={!!consentError}
            />
            <span>
              {v.firstName || 'The farmer'} has agreed that Agahani may store these details to buy
              produce, provide help and contact them about it, as required by the Digital Personal
              Data Protection Act, 2023.
            </span>
          </label>
          {consentError && (
            <p role="alert" className="mt-2 text-sm text-sindoor-700">
              {consentError}
            </p>
          )}
        </fieldset>
      )}

      <section aria-label="Review" className="rounded-lg bg-ink-50 p-4">
        <h3 className="mb-3 text-[15px] font-semibold">Review before saving</h3>
        <DetailList
          columns={3}
          items={[
            { label: 'Name', value: [v.firstName, v.lastName].filter(Boolean).join(' ') },
            { label: 'Mobile', value: v.phone },
            {
              label: 'Location',
              value: [v.village, v.block, v.district].filter(Boolean).join(', '),
            },
            {
              label: 'Land',
              value: v.totalLandAcres
                ? `${v.totalLandAcres} acres, ${humanize(v.landOwnership)}`
                : '',
            },
            {
              label: 'Crops',
              value: Array.isArray(v.crops)
                ? v.crops
                    .map((c: { cropName?: string }) => c.cropName)
                    .filter(Boolean)
                    .join(', ')
                : '',
            },
            {
              label: 'GPS',
              value: v.latitude && v.longitude ? `${v.latitude}, ${v.longitude}` : 'Not captured',
            },
          ]}
        />
      </section>
    </>
  );
}
