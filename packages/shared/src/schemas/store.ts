import { z } from 'zod';
import { STORE_STATUSES, STORE_TYPES } from '../enums';
import { INDIA_BOUNDS } from '../constants/indian-states';
import {
  PaginationQuerySchema,
  optionalDate,
  optionalEnum,
  optionalIndianMobile,
  optionalNumber,
  optionalPincode,
  optionalStateCode,
  optionalText,
  requiredNumber,
  requiredText,
  stateCode,
  withoutDefaults,
} from './common';

export const StoreBaseSchema = z.object({
  name: requiredText(120, 2),
  type: z.enum(STORE_TYPES),
  status: z.enum(STORE_STATUSES).default('PLANNED'),
  addressLine: requiredText(255, 4),
  locality: optionalText(120),
  city: requiredText(120, 2),
  district: requiredText(120, 2),
  stateCode: stateCode(),
  pincode: optionalPincode(),
  latitude: requiredNumber({ min: INDIA_BOUNDS.minLat, max: INDIA_BOUNDS.maxLat }),
  longitude: requiredNumber({ min: INDIA_BOUNDS.minLng, max: INDIA_BOUNDS.maxLng }),
  openedOn: optionalDate(),
  managerName: optionalText(120),
  managerPhone: optionalIndianMobile(),
  areaSqft: optionalNumber({ min: 0, max: 1_000_000, int: true }),
  monthlyCapacityKg: optionalNumber({ min: 0, max: 100_000_000 }),
  notes: optionalText(1000),
});

export const CreateStoreSchema = StoreBaseSchema.superRefine((d, ctx) => {
  if (d.status === 'OPERATIONAL' && !d.openedOn) {
    ctx.addIssue({
      code: 'custom',
      path: ['openedOn'],
      message: 'Add the opening date for operational stores',
    });
  }
});
export type CreateStoreInput = z.input<typeof CreateStoreSchema>;
export const UpdateStoreSchema = withoutDefaults(StoreBaseSchema).partial();
export type UpdateStoreInput = z.input<typeof UpdateStoreSchema>;

export const StoreQuerySchema = PaginationQuerySchema.extend({
  status: optionalEnum(STORE_STATUSES),
  type: optionalEnum(STORE_TYPES),
  stateCode: optionalStateCode(),
});
export type StoreQuery = z.output<typeof StoreQuerySchema>;
