import { z } from 'zod';
import {
  BROADCAST_CHANNELS,
  DOCUMENT_REVIEW_STATUSES,
  FARMER_LOCATION_TYPES,
  FARMER_STATUSES,
  FPO_QUALITY_BANDS,
  LANGUAGES,
  LOCATION_CAPTURE_SOURCES,
  LOYALTY_SEGMENTS,
  PARCEL_METHODS,
  PARCEL_TENURES,
  QUALITY_SEVERITIES,
  REGION_LEVELS,
  WHERE_NEXT_MODES,
} from '../enums';
import {
  PaginationQuerySchema,
  optionalEnum,
  optionalId,
  optionalLatitude,
  optionalLongitude,
  optionalNumber,
  optionalStateCode,
  optionalText,
  requiredNumber,
  requiredText,
} from './common';

export const RegionQuerySchema = z.object({
  level: optionalEnum(REGION_LEVELS),
  stateCode: optionalStateCode(),
  parentId: optionalId(),
  search: optionalText(120),
});

export const CreateMandiSchema = z.object({
  name: requiredText(120, 2),
  nameHi: optionalText(120),
  district: requiredText(120, 2),
  stateCode: requiredText(2, 2),
  latitude: requiredNumber({ min: 6, max: 38 }),
  longitude: requiredNumber({ min: 68, max: 98 }),
  agmarknetName: optionalText(120),
});

export const CreateCollectionPointSchema = z.object({
  name: requiredText(140, 2),
  fpoId: optionalId(),
  district: requiredText(120, 2),
  stateCode: requiredText(2, 2),
  latitude: requiredNumber({ min: 6, max: 38 }),
  longitude: requiredNumber({ min: 68, max: 98 }),
  isActive: z.boolean().default(true),
});

export const MapFeaturesQuerySchema = z.object({
  minLat: z.coerce.number().min(-90).max(90).default(21),
  minLng: z.coerce.number().min(-180).max(180).default(82),
  maxLat: z.coerce.number().min(-90).max(90).default(28),
  maxLng: z.coerce.number().min(-180).max(180).default(89),
  zoom: z.coerce.number().min(1).max(22).default(7),
  layers: optionalText(300),
  stateCode: optionalStateCode(),
  district: optionalText(120),
  city: optionalText(120),
  crop: optionalText(80),
  segment: optionalEnum(LOYALTY_SEGMENTS),
  status: optionalEnum(FARMER_STATUSES),
});

export const CaptureLocationSchema = z.object({
  type: z.enum(FARMER_LOCATION_TYPES).default('FARM'),
  latitude: requiredNumber({ min: 6, max: 38 }),
  longitude: requiredNumber({ min: 68, max: 98 }),
  accuracyMeters: requiredNumber({ min: 0, max: 10_000 }),
  source: z.enum(LOCATION_CAPTURE_SOURCES).default('OFFICER_GPS'),
  lowAccuracyReason: optionalText(300),
  photoUrl: optionalText(500),
});

export const RequestShareLocationSchema = z.object({
  type: z.enum(FARMER_LOCATION_TYPES).default('FARM'),
  channel: z.enum(['WHATSAPP', 'SMS']).default('WHATSAPP'),
});

export const SubmitPublicLocationSchema = z.object({
  latitude: requiredNumber({ min: 6, max: 38 }),
  longitude: requiredNumber({ min: 68, max: 98 }),
  accuracyMeters: requiredNumber({ min: 0, max: 10_000 }).default(25),
  source: z.enum(['FARMER_LINK', 'SATELLITE_PIN']).default('FARMER_LINK'),
  consentConfirmed: z.literal(true, {
    message: 'Please confirm permission to share this location',
  }),
});

export const LatLngVertexSchema = z.tuple([z.number().min(6).max(38), z.number().min(68).max(98)]);

export const CreateFarmParcelSchema = z.object({
  name: requiredText(120, 2),
  khasraNo: optionalText(60),
  tenure: z.enum(PARCEL_TENURES).default('OWNED'),
  cropNames: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  method: z.enum(PARCEL_METHODS).default('WALKED'),
  accuracyMeters: optionalNumber({ min: 0, max: 1000 }),
  vertices: z
    .array(LatLngVertexSchema)
    .min(3, 'A field polygon requires at least 3 points')
    .max(500),
  changeReason: optionalText(200),
});

export const ImportParcelGeometrySchema = z.object({
  name: requiredText(120, 2),
  khasraNo: optionalText(60),
  tenure: z.enum(PARCEL_TENURES).default('OWNED'),
  rawGeometry: z.string().min(10).max(500_000),
});

export const BroadcastAudienceFilterSchema = z.object({
  stateCode: optionalStateCode(),
  district: optionalText(120),
  block: optionalText(120),
  fpoId: optionalId(),
  crop: optionalText(80),
  segment: optionalEnum(LOYALTY_SEGMENTS),
  language: optionalEnum(LANGUAGES),
  status: optionalEnum(FARMER_STATUSES),
});

export const PreviewBroadcastSchema = z.object({
  filters: BroadcastAudienceFilterSchema.default({}),
  channel: z.enum(BROADCAST_CHANNELS).default('WHATSAPP'),
  includeAiContext: z.boolean().default(true),
  customOfferLine: optionalText(160),
});

export const CreateBroadcastSchema = z.object({
  title: requiredText(160, 3),
  filters: BroadcastAudienceFilterSchema.default({}),
  channel: z.enum(BROADCAST_CHANNELS).default('WHATSAPP'),
  includeAiContext: z.boolean().default(true),
  customOfferLine: optionalText(160),
  customAiNotes: z.record(z.string(), z.string().max(180)).optional(),
  scheduledFor: z.string().datetime().optional(),
  testPhone: optionalText(20),
});

export const BroadcastApprovalSchema = z.object({
  note: optionalText(300),
  confirmSend: z.boolean().default(true),
});

export const InboundWebhookSchema = z.object({
  channel: z.enum(['WHATSAPP', 'SMS']).default('WHATSAPP'),
  fromPhone: requiredText(20, 10),
  text: optionalText(1000),
  latitude: optionalLatitude(),
  longitude: optionalLongitude(),
  providerMessageId: optionalText(120),
});

export const CreateLabSchema = z.object({
  name: requiredText(160, 2),
  city: optionalText(80),
  nablCertNo: requiredText(80, 3),
  scopeSummary: optionalText(300),
  validUntil: requiredText(20, 4),
});

export const CreateQualityLimitSchema = z.object({
  productSlug: requiredText(80, 2),
  parameter: requiredText(120, 2),
  maxLimit: requiredNumber({ min: 0, max: 1_000_000 }),
  unit: requiredText(30, 1),
  severity: z.enum(QUALITY_SEVERITIES),
  source: requiredText(120, 2).default('FSSAI'),
});

export const CreateLabDocumentSchema = z.object({
  fpoId: requiredText(40, 1),
  lotCode: optionalText(60),
  batchCode: optionalText(60),
  productSlug: requiredText(80, 2),
  labId: optionalId(),
  reportNumber: requiredText(80, 2),
  sampleReceivedOn: requiredText(20, 4),
  reportIssuedOn: requiredText(20, 4),
  customerNameOnReport: requiredText(160, 2),
  sampleDescription: requiredText(200, 2),
  fileName: requiredText(160, 2),
  pdfBase64OrText: z.string().min(10).max(5_000_000),
});

export const ConfirmLabDocumentSchema = z.object({
  results: z
    .array(
      z.object({
        parameter: requiredText(120, 2),
        method: requiredText(120, 1),
        value: requiredNumber({ min: 0, max: 1_000_000 }),
        unit: requiredText(30, 1),
      }),
    )
    .min(1),
  decision: z.enum(DOCUMENT_REVIEW_STATUSES),
  confirmRedBand: z.boolean().default(false),
  adminNote: optionalText(500),
});

export const WhereNextQuerySchema = z.object({
  mode: z.enum(WHERE_NEXT_MODES).default('SELL'),
  scenarioId: optionalId(),
  crop: optionalText(80),
});

export const SaveExpansionScenarioSchema = z.object({
  name: requiredText(120, 2),
  mode: z.enum(WHERE_NEXT_MODES),
  weights: z.record(z.string(), z.number().min(0).max(100)),
});

export const AskInsightsSchema = z.object({
  question: requiredText(600, 4),
  mode: z.enum(WHERE_NEXT_MODES).default('SELL'),
  scenarioId: optionalId(),
});

export const ImportAreaIndicatorsSchema = z.object({
  areaType: z.enum(['PINCODE', 'LOCALITY', 'BLOCK', 'DISTRICT']),
  csvText: z.string().min(10).max(2_000_000),
});

export const UpdateDashboardSettingsSchema = z.object({
  loyaltyWeights: z
    .object({
      supplyShare: z.number().min(0).max(100),
      consistency: z.number().min(0).max(100),
      commitmentKept: z.number().min(0).max(100),
      quality: z.number().min(0).max(100),
      repayment: z.number().min(0).max(100),
      engagement: z.number().min(0).max(100),
    })
    .optional(),
  qualityPenalties: z
    .object({
      criticalPenalty: z.number().min(0).max(100),
      majorPenalty: z.number().min(0).max(100),
      minorPenalty: z.number().min(0).max(100),
      intakeHalfWeight: z.boolean(),
    })
    .optional(),
  whatsappCostPerMsgInr: z.number().min(0).max(50).optional(),
  smsCostPerMsgInr: z.number().min(0).max(50).optional(),
  autoApprovePriceAlert: z.boolean().optional(),
  dailyAiSpendCapInr: z.number().min(0).max(100_000).optional(),
});

export const LookupPhoneQuerySchema = z.object({
  phone: requiredText(20, 10),
});

export const BroadcastListQuerySchema = PaginationQuerySchema;
