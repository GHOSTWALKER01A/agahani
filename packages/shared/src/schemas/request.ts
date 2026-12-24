import { z } from 'zod';
import {
  PRIORITIES,
  REQUEST_CATEGORIES,
  REQUEST_CHANNELS,
  REQUEST_KINDS,
  REQUEST_STATUSES,
  UNITS,
} from '../enums';
import { STATUSES_REQUIRING_NOTE } from '../constants/rules';
import {
  PaginationQuerySchema,
  booleanish,
  optionalDate,
  optionalEnum,
  optionalId,
  optionalNumber,
  optionalStateCode,
  optionalText,
  requiredText,
  urlList,
  withoutDefaults,
} from './common';

export const RequestBaseSchema = z.object({
  farmerId: optionalId(),
  fpoId: optionalId(),
  kind: z.enum(REQUEST_KINDS),
  category: z.enum(REQUEST_CATEGORIES, { message: 'Choose a category' }),
  title: requiredText(140, 5),
  description: requiredText(4000, 10),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  channel: z.enum(REQUEST_CHANNELS).default('FIELD_VISIT'),
  resourceTypeId: optionalId(),
  quantity: optionalNumber({ min: 0, max: 10_000_000 }),
  unit: optionalEnum(UNITS),
  estimatedValueInr: optionalNumber({ min: 0, max: 100_000_000 }),
  neededBy: optionalDate(),
  attachments: urlList(10),
  assignedToId: optionalId(),
});

export const CreateRequestSchema = RequestBaseSchema.superRefine((d, ctx) => {
  if (!d.farmerId && !d.fpoId) {
    ctx.addIssue({
      code: 'custom',
      path: ['farmerId'],
      message: 'Choose the farmer or FPO raising this request',
    });
  }
  if (d.quantity !== undefined && !d.unit) {
    ctx.addIssue({ code: 'custom', path: ['unit'], message: 'Choose a unit for the quantity' });
  }
});
export type CreateRequestInput = z.input<typeof CreateRequestSchema>;
export type CreateRequestData = z.output<typeof CreateRequestSchema>;

export const UpdateRequestSchema = withoutDefaults(RequestBaseSchema)
  .omit({
    farmerId: true,
    fpoId: true,
  })
  .partial();
export type UpdateRequestInput = z.input<typeof UpdateRequestSchema>;

export const ChangeRequestStatusSchema = z
  .object({
    status: z.enum(REQUEST_STATUSES),
    note: optionalText(2000),
    notifyFarmer: z.boolean().default(false),
  })
  .superRefine((d, ctx) => {
    if (STATUSES_REQUIRING_NOTE.includes(d.status) && !d.note) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'Add a note explaining this status',
      });
    }
  });
export type ChangeRequestStatusInput = z.input<typeof ChangeRequestStatusSchema>;

export const AssignRequestSchema = z.object({ assignedToId: z.string().min(1).max(40).nullable() });
export type AssignRequestInput = z.input<typeof AssignRequestSchema>;

export const AddRequestCommentSchema = z.object({ body: requiredText(2000, 1) });
export type AddRequestCommentInput = z.input<typeof AddRequestCommentSchema>;

export const RequestQuerySchema = PaginationQuerySchema.extend({
  status: optionalEnum(REQUEST_STATUSES),
  /** Shortcut: "open" returns every not-yet-resolved status. */
  bucket: optionalEnum(['open', 'resolved', 'all'] as const),
  kind: optionalEnum(REQUEST_KINDS),
  category: optionalEnum(REQUEST_CATEGORIES),
  priority: optionalEnum(PRIORITIES),
  farmerId: optionalId(),
  fpoId: optionalId(),
  assignedToId: optionalId(),
  stateCode: optionalStateCode(),
  overdue: booleanish(),
});
export type RequestQuery = z.output<typeof RequestQuerySchema>;
