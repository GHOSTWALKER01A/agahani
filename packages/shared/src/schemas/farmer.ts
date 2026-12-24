import { z } from 'zod';
import {
  CONSENT_METHODS,
  EDUCATION_LEVELS,
  FARMER_STATUSES,
  FARMING_PRACTICES,
  GENDERS,
  GOVT_SCHEMES,
  INCOME_BANDS,
  IRRIGATION_SOURCES,
  LANDHOLDING_CLASSES,
  LAND_OWNERSHIP,
  LANGUAGES,
  LOYALTY_SEGMENTS,
  ONBOARDING_SOURCES,
  PHONE_OWNERS,
  SEASONS,
  SOCIAL_CATEGORIES,
  SOIL_TYPES,
} from '../enums';
import {
  PaginationQuerySchema,
  booleanish,
  indianMobile,
  optionalBankAccount,
  optionalDate,
  optionalEmail,
  optionalEnum,
  optionalId,
  optionalIfsc,
  optionalIndianMobile,
  optionalLatitude,
  optionalLongitude,
  optionalNumber,
  optionalPan,
  optionalPincode,
  optionalStateCode,
  optionalText,
  optionalUpi,
  requiredNumber,
  requiredText,
  stateCode,
  stringList,
  withoutDefaults,
} from './common';

export const FarmerCropSchema = z.object({
  resourceTypeId: optionalId(),
  cropName: requiredText(80, 2),
  variety: optionalText(80),
  season: z.enum(SEASONS, { message: 'Choose a season' }),
  areaAcres: requiredNumber({ min: 0.01, max: 2000 }),
  expectedYieldQuintal: optionalNumber({ min: 0, max: 100000 }),
  lastSeasonYieldQuintal: optionalNumber({ min: 0, max: 100000 }),
  /** What the farmer is willing to sell after household use: Agahani's sourcing potential. */
  marketableSurplusQuintal: optionalNumber({ min: 0, max: 100000 }),
  sowingMonth: optionalNumber({ min: 1, max: 12, int: true }),
  harvestMonth: optionalNumber({ min: 1, max: 12, int: true }),
});
export type FarmerCropInput = z.input<typeof FarmerCropSchema>;
export type FarmerCropData = z.output<typeof FarmerCropSchema>;

/** Base object without cross-field rules, so it can be extended / made partial. */
export const FarmerBaseSchema = z.object({
  // 1. Personal & contact
  firstName: requiredText(60, 2),
  lastName: optionalText(60),
  fatherOrSpouseName: optionalText(120),
  gender: z.enum(GENDERS, { message: 'Choose a gender' }),
  dateOfBirth: optionalDate(),
  phone: indianMobile(),
  phoneOwner: z.enum(PHONE_OWNERS).default('SELF'),
  alternatePhone: optionalIndianMobile(),
  whatsappAvailable: z.boolean().default(false),
  email: optionalEmail(),
  preferredLanguage: z.enum(LANGUAGES).default('HINDI'),
  educationLevel: optionalEnum(EDUCATION_LEVELS),
  householdSize: optionalNumber({ min: 1, max: 40, int: true }),
  socialCategory: optionalEnum(SOCIAL_CATEGORIES),
  photoUrl: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),

  // 2. Identity, bank & payments (Aadhaar: last 4 digits only)
  aadhaarLast4: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z
      .string()
      .regex(/^\d{4}$/, 'Last 4 digits only')
      .optional(),
  ),
  pmKisanId: optionalText(30),
  pan: optionalPan(),
  kccHolder: z.boolean().default(false),
  kccLimitInr: optionalNumber({ min: 0, max: 10_000_000 }),
  bankAccountHolder: optionalText(120),
  bankName: optionalText(120),
  bankIfsc: optionalIfsc(),
  /** Encrypted at rest by the API; only the last 4 digits are ever returned. */
  bankAccountNumber: optionalBankAccount(),
  upiId: optionalUpi(),

  // 3. Address & location
  village: requiredText(120, 2),
  gramPanchayat: optionalText(120),
  block: requiredText(120, 2),
  district: requiredText(120, 2),
  stateCode: stateCode(),
  pincode: optionalPincode(),
  latitude: optionalLatitude(),
  longitude: optionalLongitude(),

  // 4. Land & farming
  totalLandAcres: requiredNumber({ min: 0, max: 5000 }),
  cultivableLandAcres: optionalNumber({ min: 0, max: 5000 }),
  irrigatedLandAcres: optionalNumber({ min: 0, max: 5000 }),
  landOwnership: z.enum(LAND_OWNERSHIP, { message: 'Choose ownership' }),
  khasraNumbers: optionalText(255),
  soilType: optionalEnum(SOIL_TYPES),
  soilHealthCardNo: optionalText(40),
  irrigationSources: z.array(z.enum(IRRIGATION_SOURCES)).max(10).default([]),
  farmingPractice: z.enum(FARMING_PRACTICES).default('CONVENTIONAL'),
  organicCertificationBody: optionalText(120),
  crops: z.array(FarmerCropSchema).max(20).default([]),

  // 5. Assets, finance & schemes
  livestockCattle: optionalNumber({ min: 0, max: 5000, int: true }),
  livestockBuffalo: optionalNumber({ min: 0, max: 5000, int: true }),
  livestockGoatSheep: optionalNumber({ min: 0, max: 5000, int: true }),
  livestockPoultry: optionalNumber({ min: 0, max: 100000, int: true }),
  ownsTractor: z.boolean().default(false),
  ownsSmartphone: z.boolean().default(false),
  storageCapacityQuintal: optionalNumber({ min: 0, max: 100000 }),
  annualFarmIncomeBand: optionalEnum(INCOME_BANDS),
  hasOutstandingLoan: z.boolean().default(false),
  schemes: z.array(z.enum(GOVT_SCHEMES)).max(GOVT_SCHEMES.length).default([]),

  // 6. FPO, GI & Agahani relationship
  fpoId: optionalId(),
  fpoMembershipNo: optionalText(40),
  fpoShares: optionalNumber({ min: 0, max: 100000, int: true }),
  giAuthorisedUser: z.boolean().default(false),
  giRegistrationNo: optionalText(60),
  status: z.enum(FARMER_STATUSES).default('ONBOARDED'),
  onboardingSource: z.enum(ONBOARDING_SOURCES).default('FIELD_VISIT'),
  consentMethod: z.enum(CONSENT_METHODS).default('WRITTEN_FORM'),
  tags: stringList(15, 40),
  notes: optionalText(2000),
});

type FarmerShape = Partial<z.output<typeof FarmerBaseSchema>>;

function farmerRules(d: FarmerShape, ctx: z.RefinementCtx) {
  const total = d.totalLandAcres;
  if (total !== undefined && d.cultivableLandAcres !== undefined && d.cultivableLandAcres > total) {
    ctx.addIssue({
      code: 'custom',
      path: ['cultivableLandAcres'],
      message: 'Cannot exceed total land',
    });
  }
  const irrigableCeiling = d.cultivableLandAcres ?? total;
  if (
    irrigableCeiling !== undefined &&
    d.irrigatedLandAcres !== undefined &&
    d.irrigatedLandAcres > irrigableCeiling
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['irrigatedLandAcres'],
      message: 'Cannot exceed cultivable land',
    });
  }
  if ((d.latitude === undefined) !== (d.longitude === undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['longitude'],
      message: 'Enter both latitude and longitude, or neither',
    });
  }
  if (d.giAuthorisedUser && !d.giRegistrationNo) {
    ctx.addIssue({
      code: 'custom',
      path: ['giRegistrationNo'],
      message: 'Required for GI authorised users',
    });
  }
  if (d.fpoShares && !d.fpoId) {
    ctx.addIssue({
      code: 'custom',
      path: ['fpoId'],
      message: 'Choose the FPO these shares belong to',
    });
  }
  if (d.farmingPractice === 'ORGANIC_CERTIFIED' && !d.organicCertificationBody) {
    ctx.addIssue({
      code: 'custom',
      path: ['organicCertificationBody'],
      message: 'Name the certifying body',
    });
  }
  if (d.kccLimitInr && !d.kccHolder) {
    ctx.addIssue({
      code: 'custom',
      path: ['kccHolder'],
      message: 'Mark the farmer as a KCC holder',
    });
  }
  if (d.dateOfBirth) {
    const age = (Date.now() - d.dateOfBirth.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age < 18 || age > 110) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateOfBirth'],
        message: 'Farmer must be 18 or older',
      });
    }
  }
  if (total !== undefined && d.crops?.length) {
    const bySeason = new Map<string, number>();
    for (const c of d.crops)
      bySeason.set(c.season, (bySeason.get(c.season) ?? 0) + (c.areaAcres ?? 0));
    for (const [season, area] of bySeason) {
      if (area > total + 0.001) {
        ctx.addIssue({
          code: 'custom',
          path: ['crops'],
          message: `${season.toLowerCase()} crop area (${area} ac) exceeds total land`,
        });
      }
    }
  }
}

export const CreateFarmerSchema = FarmerBaseSchema.extend({
  consentGiven: z.literal(true, { message: 'Record the farmer’s consent before saving' }),
}).superRefine(farmerRules);
export type CreateFarmerInput = z.input<typeof CreateFarmerSchema>;
export type CreateFarmerData = z.output<typeof CreateFarmerSchema>;

/** Optional fields an edit may blank out; sent as `clearFields` because empty inputs otherwise mean "unchanged". */
export const FARMER_CLEARABLE_FIELDS = [
  'lastName',
  'fatherOrSpouseName',
  'dateOfBirth',
  'alternatePhone',
  'email',
  'educationLevel',
  'householdSize',
  'socialCategory',
  'photoUrl',
  'aadhaarLast4',
  'pmKisanId',
  'pan',
  'kccLimitInr',
  'bankAccountHolder',
  'bankName',
  'bankIfsc',
  'upiId',
  'gramPanchayat',
  'pincode',
  'latitude',
  'longitude',
  'cultivableLandAcres',
  'irrigatedLandAcres',
  'khasraNumbers',
  'soilType',
  'soilHealthCardNo',
  'organicCertificationBody',
  'livestockCattle',
  'livestockBuffalo',
  'livestockGoatSheep',
  'livestockPoultry',
  'storageCapacityQuintal',
  'annualFarmIncomeBand',
  'fpoId',
  'fpoMembershipNo',
  'fpoShares',
  'giRegistrationNo',
  'notes',
] as const;

export const UpdateFarmerSchema = withoutDefaults(FarmerBaseSchema)
  .partial()
  .extend({
    clearFields: z
      .array(z.enum(FARMER_CLEARABLE_FIELDS))
      .max(FARMER_CLEARABLE_FIELDS.length)
      .default([]),
  })
  .superRefine(farmerRules);
export type UpdateFarmerInput = z.input<typeof UpdateFarmerSchema>;
export type UpdateFarmerData = z.output<typeof UpdateFarmerSchema>;

export const FarmerQuerySchema = PaginationQuerySchema.extend({
  stateCode: optionalStateCode(),
  district: optionalText(120),
  status: optionalEnum(FARMER_STATUSES),
  gender: optionalEnum(GENDERS),
  landholdingClass: optionalEnum(LANDHOLDING_CLASSES),
  fpoId: optionalId(),
  loyaltySegment: optionalEnum(LOYALTY_SEGMENTS),
  giAuthorisedUser: booleanish(),
});
export type FarmerQuery = z.output<typeof FarmerQuerySchema>;

/** Fields shown in each step of the "Add farmer" wizard; used for per-step validation. */
export const FARMER_FORM_STEPS = [
  {
    id: 'personal',
    title: 'Personal & contact',
    description: 'Who the farmer is and how to reach them.',
    fields: [
      'firstName',
      'lastName',
      'fatherOrSpouseName',
      'gender',
      'dateOfBirth',
      'phone',
      'alternatePhone',
      'whatsappAvailable',
      'email',
      'preferredLanguage',
      'educationLevel',
      'householdSize',
      'socialCategory',
    ],
  },
  {
    id: 'location',
    title: 'Address & location',
    description: 'Village, block and GPS point used on the map.',
    fields: [
      'village',
      'gramPanchayat',
      'block',
      'district',
      'stateCode',
      'pincode',
      'latitude',
      'longitude',
    ],
  },
  {
    id: 'land',
    title: 'Land & farming',
    description: 'Holding size, soil, water and practice.',
    fields: [
      'totalLandAcres',
      'cultivableLandAcres',
      'irrigatedLandAcres',
      'landOwnership',
      'khasraNumbers',
      'soilType',
      'soilHealthCardNo',
      'irrigationSources',
      'farmingPractice',
      'organicCertificationBody',
    ],
  },
  {
    id: 'crops',
    title: 'Crops & surplus',
    description: 'What is grown each season and how much can be sold.',
    fields: ['crops'],
  },
  {
    id: 'finance',
    title: 'Assets, bank & schemes',
    description: 'Livestock, equipment, payments and scheme enrolment.',
    fields: [
      'livestockCattle',
      'livestockBuffalo',
      'livestockGoatSheep',
      'livestockPoultry',
      'ownsTractor',
      'ownsSmartphone',
      'storageCapacityQuintal',
      'annualFarmIncomeBand',
      'hasOutstandingLoan',
      'schemes',
      'aadhaarLast4',
      'pmKisanId',
      'pan',
      'kccHolder',
      'kccLimitInr',
      'bankAccountHolder',
      'bankName',
      'bankIfsc',
      'bankAccountNumber',
      'upiId',
    ],
  },
  {
    id: 'relationship',
    title: 'FPO, GI & consent',
    description: 'FPO membership, GI status and the farmer’s consent.',
    fields: [
      'fpoId',
      'fpoMembershipNo',
      'fpoShares',
      'giAuthorisedUser',
      'giRegistrationNo',
      'status',
      'onboardingSource',
      'consentMethod',
      'consentGiven',
      'tags',
      'notes',
    ],
  },
] as const;
