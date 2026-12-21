import { z } from 'zod';
import { LabTestResultRowSchema, LeadProductNeedSchema } from './public';
import {
  DEFAULT_EXPANSION_WEIGHTS,
  DEFAULT_LOCAL_LAND_UNITS,
  DEFAULT_LOYALTY_WEIGHTS,
  DEFAULT_QUALITY_PENALTIES,
} from '../constants/scoring';

export const LeadProductsJsonSchema = z.array(LeadProductNeedSchema).catch([]);
export const PublicLabResultsJsonSchema = z.array(LabTestResultRowSchema).catch([]);

export const LoyaltyScorePartSchema = z.object({
  key: z.enum([
    'supplyShare',
    'consistency',
    'commitmentKept',
    'quality',
    'repayment',
    'engagement',
  ]),
  label: z.string(),
  weight: z.number(),
  effectiveWeight: z.number(),
  score: z.number().nullable(),
});
export const LoyaltyScorePartsJsonSchema = z.array(LoyaltyScorePartSchema).catch([]);

export const LoyaltyWeightsConfigSchema = z
  .object({
    supplyShare: z.number(),
    consistency: z.number(),
    commitmentKept: z.number(),
    quality: z.number(),
    repayment: z.number(),
    engagement: z.number(),
  })
  .catch(DEFAULT_LOYALTY_WEIGHTS);

export const QualityPenaltiesConfigSchema = z
  .object({
    criticalPenalty: z.number(),
    majorPenalty: z.number(),
    minorPenalty: z.number(),
    intakeHalfWeight: z.boolean(),
  })
  .catch(DEFAULT_QUALITY_PENALTIES);

export const ExpansionWeightsConfigSchema = z
  .object({
    sell: z.object({
      agahaniDemand: z.number(),
      householdsDensity: z.number(),
      economicLevel: z.number(),
      modernGrocery: z.number(),
      deliveryCost: z.number(),
      quickCommerce: z.number(),
    }),
    source: z.object({
      cropProduction: z.number(),
      matchingFpos: z.number(),
      priceRoom: z.number(),
      distanceToMill: z.number(),
      existingNetwork: z.number(),
      giRegionMatch: z.number(),
    }),
  })
  .catch(DEFAULT_EXPANSION_WEIGHTS);

export const LocalUnitsJsonSchema = z
  .array(
    z.object({
      district: z.string(),
      unitName: z.string(),
      acresPerUnit: z.number(),
    }),
  )
  .catch(DEFAULT_LOCAL_LAND_UNITS);

export const LatLngPolygonJsonSchema = z.array(z.tuple([z.number(), z.number()])).catch([]);

export const ExpansionWeightMapJsonSchema = z.record(z.string(), z.number()).catch({});

export const BroadcastFiltersJsonSchema = z
  .object({
    stateCode: z.string().optional(),
    district: z.string().optional(),
    block: z.string().optional(),
    fpoId: z.string().optional(),
    segment: z.string().optional(),
    crop: z.string().optional(),
    language: z.string().optional(),
    status: z.string().optional(),
  })
  .catch({});
