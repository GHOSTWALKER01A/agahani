import { z } from 'zod';
import {
  ASSISTANCE_NATURES,
  ASSISTANCE_STATUSES,
  ASSISTANCE_TYPES,
  PAYMENT_MODES,
  REPAYMENT_STATUSES,
  SEASONS,
  UNITS,
} from '../enums';
import {
  PaginationQuerySchema,
  optionalDate,
  optionalEnum,
  optionalId,
  optionalNumber,
  optionalStateCode,
  optionalText,
  requiredDate,
  requiredNumber,
  requiredText,
  urlList,
  withoutDefaults,
} from './common';

export const AssistanceBaseSchema = z.object({
  farmerId: optionalId(),
  fpoId: optionalId(),
  requestId: optionalId(),
  nature: z.enum(ASSISTANCE_NATURES),
  type: z.enum(ASSISTANCE_TYPES, { message: 'Choose what kind of help this was' }),
  title: requiredText(140, 3),
  description: optionalText(2000),
  resourceTypeId: optionalId(),
  quantity: optionalNumber({ min: 0, max: 10_000_000 }),
  unit: optionalEnum(UNITS),
  /** Money disbursed, or market value of goods/services delivered. */
  amountInr: optionalNumber({ min: 0, max: 100_000_000 }),
  /** Estimated net gain for the farmer (e.g. premium over mandi × quantity). */
  farmerBenefitInr: optionalNumber({ min: 0, max: 100_000_000 }),
  beneficiaryCount: requiredNumber({ min: 1, max: 100000, int: true }).default(1),
  isRepayable: z.boolean().default(false),
  repaymentDueDate: optionalDate(),
  interestRatePct: optionalNumber({ min: 0, max: 36 }),
  status: z.enum(ASSISTANCE_STATUSES).default('DELIVERED'),
  deliveredOn: optionalDate(),
  season: optionalEnum(SEASONS),
  fundingSource: optionalText(120),
  evidenceUrls: urlList(10),
  notes: optionalText(2000),
});

type AssistanceShape = Partial<z.output<typeof AssistanceBaseSchema>>;

function assistanceRules(d: AssistanceShape, ctx: z.RefinementCtx, isCreate: boolean) {
  if (isCreate && !d.farmerId && !d.fpoId) {
    ctx.addIssue({
      code: 'custom',
      path: ['farmerId'],
      message: 'Choose the farmer or FPO who received this help',
    });
  }
  if (d.nature === 'ECONOMIC' && d.amountInr === undefined) {
    ctx.addIssue({ code: 'custom', path: ['amountInr'], message: 'Economic help needs an amount' });
  }
  if (d.nature === 'IN_KIND' && d.quantity === undefined) {
    ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'In-kind help needs a quantity' });
  }
  if (d.quantity !== undefined && !d.unit) {
    ctx.addIssue({ code: 'custom', path: ['unit'], message: 'Choose a unit' });
  }
  if (d.isRepayable) {
    if (!d.amountInr)
      ctx.addIssue({
        code: 'custom',
        path: ['amountInr'],
        message: 'Repayable help needs an amount',
      });
    if (!d.repaymentDueDate)
      ctx.addIssue({
        code: 'custom',
        path: ['repaymentDueDate'],
        message: 'Add a repayment due date',
      });
    if (d.nature === 'SERVICE')
      ctx.addIssue({
        code: 'custom',
        path: ['isRepayable'],
        message: 'Services cannot be repayable',
      });
  }
  if ((d.status === 'DELIVERED' || d.status === 'VERIFIED') && !d.deliveredOn) {
    ctx.addIssue({ code: 'custom', path: ['deliveredOn'], message: 'Add the delivery date' });
  }
}

export const CreateAssistanceSchema = AssistanceBaseSchema.superRefine((d, ctx) =>
  assistanceRules(d, ctx, true),
);
export type CreateAssistanceInput = z.input<typeof CreateAssistanceSchema>;
export type CreateAssistanceData = z.output<typeof CreateAssistanceSchema>;

export const UpdateAssistanceSchema = withoutDefaults(AssistanceBaseSchema)
  .omit({ farmerId: true, fpoId: true })
  .partial()
  .superRefine((d, ctx) => assistanceRules(d, ctx, false));
export type UpdateAssistanceInput = z.input<typeof UpdateAssistanceSchema>;

export const RecordRepaymentSchema = z.object({
  amountInr: requiredNumber({ min: 1, max: 100_000_000 }),
  paidOn: requiredDate(),
  mode: z.enum(PAYMENT_MODES),
  reference: optionalText(120),
  notes: optionalText(500),
});
export type RecordRepaymentInput = z.input<typeof RecordRepaymentSchema>;

export const AssistanceQuerySchema = PaginationQuerySchema.extend({
  nature: optionalEnum(ASSISTANCE_NATURES),
  type: optionalEnum(ASSISTANCE_TYPES),
  status: optionalEnum(ASSISTANCE_STATUSES),
  repaymentStatus: optionalEnum(REPAYMENT_STATUSES),
  farmerId: optionalId(),
  fpoId: optionalId(),
  requestId: optionalId(),
  stateCode: optionalStateCode(),
  from: optionalDate(),
  to: optionalDate(),
});
export type AssistanceQuery = z.output<typeof AssistanceQuerySchema>;
