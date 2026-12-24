import { z } from 'zod';
import {
  FPO_LEGAL_FORMS,
  FPO_PROMOTION_SCHEMES,
  FPO_QUALITY_BANDS,
  PARTNERSHIP_STATUSES,
} from '../enums';
import {
  PaginationQuerySchema,
  booleanish,
  indianMobile,
  optionalBankAccount,
  optionalCin,
  optionalDate,
  optionalEmail,
  optionalEnum,
  optionalFssai,
  optionalGstin,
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
  requiredNumber,
  requiredText,
  stateCode,
  stringList,
  withoutDefaults,
} from './common';

export const FpoBaseSchema = z.object({
  // 1. Identity & registration
  name: requiredText(160, 3),
  shortName: optionalText(40),
  legalForm: z.enum(FPO_LEGAL_FORMS, { message: 'Choose the legal form' }),
  registrationNumber: optionalText(60),
  cin: optionalCin(),
  registrationDate: optionalDate(),
  pan: optionalPan(),
  gstin: optionalGstin(),
  fssaiLicenseNo: optionalFssai(),
  eNamRegistered: z.boolean().default(false),
  promotionScheme: optionalEnum(FPO_PROMOTION_SCHEMES),
  promotingInstitution: optionalText(160),

  // 2. Office & coverage
  addressLine: optionalText(255),
  villageOrTown: optionalText(120),
  block: requiredText(120, 2),
  district: requiredText(120, 2),
  stateCode: stateCode(),
  pincode: optionalPincode(),
  latitude: optionalLatitude(),
  longitude: optionalLongitude(),
  villagesCovered: optionalNumber({ min: 0, max: 5000, int: true }),
  operationalDistricts: stringList(20, 120),

  // 3. Leadership & contacts
  chairpersonName: requiredText(120, 2),
  chairpersonPhone: indianMobile(),
  ceoName: optionalText(120),
  ceoPhone: optionalIndianMobile(),
  contactEmail: optionalEmail(),
  boardSize: optionalNumber({ min: 1, max: 30, int: true }),
  womenDirectors: optionalNumber({ min: 0, max: 30, int: true }),

  // 4. Members & capital
  totalMembers: requiredNumber({ min: 1, max: 200000, int: true }),
  womenMembers: optionalNumber({ min: 0, max: 200000, int: true }),
  smallMarginalMembers: optionalNumber({ min: 0, max: 200000, int: true }),
  authorisedCapitalInr: optionalNumber({ min: 0 }),
  paidUpCapitalInr: optionalNumber({ min: 0 }),
  lastFyTurnoverInr: optionalNumber({ min: 0 }),

  // 5. Commodities & infrastructure
  primaryCommodities: z
    .array(z.string().trim().min(1).max(60))
    .min(1, 'Add at least one commodity')
    .max(20),
  resourceTypeIds: z.array(z.string().min(1).max(40)).max(50).default([]),
  annualSupplyCapacityQuintal: optionalNumber({ min: 0, max: 10_000_000 }),
  hasWarehouse: z.boolean().default(false),
  warehouseCapacityMt: optionalNumber({ min: 0, max: 1_000_000 }),
  hasProcessingUnit: z.boolean().default(false),
  processingDetails: optionalText(500),
  hasGradingSorting: z.boolean().default(false),
  hasColdStorage: z.boolean().default(false),
  hasCustomHiringCentre: z.boolean().default(false),
  hasTransport: z.boolean().default(false),

  // 6. Bank, GI & partnership
  bankName: optionalText(120),
  bankIfsc: optionalIfsc(),
  bankAccountNumber: optionalBankAccount(),
  giAuthorisedUser: z.boolean().default(false),
  giRegistrationNo: optionalText(60),
  partnershipStatus: z.enum(PARTNERSHIP_STATUSES).default('PROSPECT'),
  mouSignedOn: optionalDate(),
  mouValidTill: optionalDate(),
  relationshipManagerId: optionalId(),
  qualityRating: optionalNumber({ min: 1, max: 5, int: true }),
  notes: optionalText(2000),
});

type FpoShape = Partial<z.output<typeof FpoBaseSchema>>;

function fpoRules(d: FpoShape, ctx: z.RefinementCtx) {
  const members = d.totalMembers;
  if (members !== undefined) {
    if (d.womenMembers !== undefined && d.womenMembers > members) {
      ctx.addIssue({
        code: 'custom',
        path: ['womenMembers'],
        message: 'Cannot exceed total members',
      });
    }
    if (d.smallMarginalMembers !== undefined && d.smallMarginalMembers > members) {
      ctx.addIssue({
        code: 'custom',
        path: ['smallMarginalMembers'],
        message: 'Cannot exceed total members',
      });
    }
  }
  if (
    d.boardSize !== undefined &&
    d.womenDirectors !== undefined &&
    d.womenDirectors > d.boardSize
  ) {
    ctx.addIssue({ code: 'custom', path: ['womenDirectors'], message: 'Cannot exceed board size' });
  }
  if (
    d.authorisedCapitalInr !== undefined &&
    d.paidUpCapitalInr !== undefined &&
    d.paidUpCapitalInr > d.authorisedCapitalInr
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['paidUpCapitalInr'],
      message: 'Paid-up capital cannot exceed authorised capital',
    });
  }
  if (
    (d.partnershipStatus === 'MOU_SIGNED' || d.partnershipStatus === 'ACTIVE') &&
    !d.mouSignedOn
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['mouSignedOn'],
      message: 'Add the MoU date for signed or active partners',
    });
  }
  if (d.mouSignedOn && d.mouValidTill && d.mouValidTill <= d.mouSignedOn) {
    ctx.addIssue({
      code: 'custom',
      path: ['mouValidTill'],
      message: 'Must be after the signing date',
    });
  }
  if (d.giAuthorisedUser && !d.giRegistrationNo) {
    ctx.addIssue({
      code: 'custom',
      path: ['giRegistrationNo'],
      message: 'Required for GI authorised users',
    });
  }
  if (d.hasWarehouse === false && d.warehouseCapacityMt) {
    ctx.addIssue({
      code: 'custom',
      path: ['hasWarehouse'],
      message: 'Tick “has warehouse” or clear the capacity',
    });
  }
  if ((d.latitude === undefined) !== (d.longitude === undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['longitude'],
      message: 'Enter both latitude and longitude, or neither',
    });
  }
}

export const CreateFpoSchema = FpoBaseSchema.superRefine(fpoRules);
export type CreateFpoInput = z.input<typeof CreateFpoSchema>;
export type CreateFpoData = z.output<typeof CreateFpoSchema>;

export const FPO_CLEARABLE_FIELDS = [
  'shortName',
  'registrationNumber',
  'cin',
  'registrationDate',
  'pan',
  'gstin',
  'fssaiLicenseNo',
  'promotionScheme',
  'promotingInstitution',
  'addressLine',
  'villageOrTown',
  'pincode',
  'latitude',
  'longitude',
  'villagesCovered',
  'ceoName',
  'ceoPhone',
  'contactEmail',
  'boardSize',
  'womenDirectors',
  'womenMembers',
  'smallMarginalMembers',
  'authorisedCapitalInr',
  'paidUpCapitalInr',
  'lastFyTurnoverInr',
  'annualSupplyCapacityQuintal',
  'warehouseCapacityMt',
  'processingDetails',
  'bankName',
  'bankIfsc',
  'giRegistrationNo',
  'mouSignedOn',
  'mouValidTill',
  'relationshipManagerId',
  'qualityRating',
  'notes',
] as const;

export const UpdateFpoSchema = withoutDefaults(FpoBaseSchema)
  .partial()
  .extend({
    clearFields: z.array(z.enum(FPO_CLEARABLE_FIELDS)).max(FPO_CLEARABLE_FIELDS.length).default([]),
  })
  .superRefine(fpoRules);
export type UpdateFpoInput = z.input<typeof UpdateFpoSchema>;
export type UpdateFpoData = z.output<typeof UpdateFpoSchema>;

export const FpoQuerySchema = PaginationQuerySchema.extend({
  stateCode: optionalStateCode(),
  district: optionalText(120),
  partnershipStatus: optionalEnum(PARTNERSHIP_STATUSES),
  qualityBand: optionalEnum(FPO_QUALITY_BANDS),
  legalForm: optionalEnum(FPO_LEGAL_FORMS),
  resourceTypeId: optionalId(),
  giAuthorisedUser: booleanish(),
});
export type FpoQuery = z.output<typeof FpoQuerySchema>;

export const FPO_FORM_STEPS = [
  {
    id: 'identity',
    title: 'Identity & registration',
    description: 'Legal form, registration numbers and promoting scheme.',
    fields: [
      'name',
      'shortName',
      'legalForm',
      'registrationNumber',
      'cin',
      'registrationDate',
      'pan',
      'gstin',
      'fssaiLicenseNo',
      'eNamRegistered',
      'promotionScheme',
      'promotingInstitution',
    ],
  },
  {
    id: 'coverage',
    title: 'Office & coverage',
    description: 'Registered office, GPS point and catchment.',
    fields: [
      'addressLine',
      'villageOrTown',
      'block',
      'district',
      'stateCode',
      'pincode',
      'latitude',
      'longitude',
      'villagesCovered',
      'operationalDistricts',
    ],
  },
  {
    id: 'leadership',
    title: 'Leadership & contacts',
    description: 'Chairperson, CEO and board composition.',
    fields: [
      'chairpersonName',
      'chairpersonPhone',
      'ceoName',
      'ceoPhone',
      'contactEmail',
      'boardSize',
      'womenDirectors',
    ],
  },
  {
    id: 'members',
    title: 'Members & capital',
    description: 'Shareholder base and financial size.',
    fields: [
      'totalMembers',
      'womenMembers',
      'smallMarginalMembers',
      'authorisedCapitalInr',
      'paidUpCapitalInr',
      'lastFyTurnoverInr',
    ],
  },
  {
    id: 'supply',
    title: 'Commodities & infrastructure',
    description: 'What they can supply to Agahani and the assets they run.',
    fields: [
      'primaryCommodities',
      'resourceTypeIds',
      'annualSupplyCapacityQuintal',
      'hasWarehouse',
      'warehouseCapacityMt',
      'hasProcessingUnit',
      'processingDetails',
      'hasGradingSorting',
      'hasColdStorage',
      'hasCustomHiringCentre',
      'hasTransport',
    ],
  },
  {
    id: 'partnership',
    title: 'Bank, GI & partnership',
    description: 'Payments, GI authorisation and where the partnership stands.',
    fields: [
      'bankName',
      'bankIfsc',
      'bankAccountNumber',
      'giAuthorisedUser',
      'giRegistrationNo',
      'partnershipStatus',
      'mouSignedOn',
      'mouValidTill',
      'relationshipManagerId',
      'qualityRating',
      'notes',
    ],
  },
] as const;
