import { z } from 'zod';
import {
  DATA_SUBJECT_REQUEST_STATUSES,
  DATA_SUBJECT_REQUEST_TYPES,
  LANGUAGES,
  PROCUREMENT_PAYOUT_STATUSES,
  SEASONS,
} from '../enums';
import {
  PaginationQuerySchema,
  optionalEnum,
  optionalId,
  optionalNumber,
  optionalText,
  requiredNumber,
  requiredText,
} from './common';

export const RevealBankAccountSchema = z.object({
  reason: requiredText(200, 4),
});

export const RecordConsentWithdrawalSchema = z.object({
  reason: requiredText(400, 4),
});

export const CreateDataSubjectRequestSchema = z.object({
  farmerId: requiredText(40, 1),
  type: z.enum(DATA_SUBJECT_REQUEST_TYPES),
  notes: optionalText(600),
});

export const UpdateDataSubjectRequestSchema = z.object({
  status: z.enum(DATA_SUBJECT_REQUEST_STATUSES),
  outcome: optionalText(600),
});

export const BulkCsvImportSchema = z.object({
  fileName: requiredText(160, 1).default('import.csv'),
  csvText: z
    .string({ message: 'Upload a CSV file' })
    .min(5, 'CSV file is empty')
    .max(2_000_000, 'CSV file exceeds 2 MB limit'),
});

export const CreateProcurementLotSchema = z
  .object({
    farmerId: optionalId(),
    fpoId: optionalId(),
    resourceTypeId: requiredText(40, 1),
    storeId: requiredText(40, 1),
    grossWeightKg: requiredNumber({ min: 1, max: 500_000 }),
    moisturePct: requiredNumber({ min: 0, max: 45 }),
    foreignMatterPct: requiredNumber({ min: 0, max: 25 }).default(0),
    brokenGrainsPct: requiredNumber({ min: 0, max: 50 }).default(0),
    mandiModalPerQtl: requiredNumber({ min: 100, max: 500_000 }),
    agahaniPremiumPerQtl: requiredNumber({ min: 0, max: 100_000 }).default(0),
    millingCostPerKg: optionalNumber({ min: 0, max: 1000 }),
    deductCreditInr: optionalNumber({ min: 0, max: 5_000_000 }),
    harvestSeason: optionalEnum(SEASONS),
    overrideReason: optionalText(400),
    notes: optionalText(600),
  })
  .superRefine((d, ctx) => {
    if (!d.farmerId && !d.fpoId) {
      ctx.addIssue({
        code: 'custom',
        path: ['farmerId'],
        message: 'Select a farmer or an FPO for this lot',
      });
    }
  });
export type CreateProcurementLotInput = z.input<typeof CreateProcurementLotSchema>;

export const ProcurementQuerySchema = PaginationQuerySchema.extend({
  farmerId: optionalId(),
  fpoId: optionalId(),
  storeId: optionalId(),
});

export const StoreTransferSchema = z
  .object({
    resourceTypeId: requiredText(40, 1),
    fromStoreId: requiredText(40, 1),
    toStoreId: requiredText(40, 1),
    quantity: requiredNumber({ min: 0.01, max: 1_000_000 }),
    batchCode: optionalText(40),
    notes: optionalText(400),
  })
  .superRefine((d, ctx) => {
    if (d.fromStoreId === d.toStoreId) {
      ctx.addIssue({
        code: 'custom',
        path: ['toStoreId'],
        message: 'Destination store must be different from source store',
      });
    }
  });

export const UpdateFarmerConsentMetaSchema = z.object({
  consentNoticeVersion: requiredText(20, 1).default('v1.0'),
  consentLanguage: z.enum(LANGUAGES).default('HINDI'),
});

export const UpdatePayoutStatusSchema = z.object({
  payoutStatus: z.enum(PROCUREMENT_PAYOUT_STATUSES),
});
