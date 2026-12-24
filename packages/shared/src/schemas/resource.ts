import { z } from 'zod';
import {
  GI_INDICATIONS,
  PRICE_SOURCES,
  RESOURCE_STAGES,
  SEASONS,
  STOCK_MOVEMENT_TYPES,
  UNITS,
} from '../enums';
import {
  PaginationQuerySchema,
  booleanish,
  optionalDate,
  optionalEnum,
  optionalId,
  optionalNumber,
  optionalStateCode,
  optionalText,
  requiredDate,
  requiredNumber,
  requiredText,
  stateCode,
  withoutDefaults,
} from './common';

// ---------- Main products (Rice, Dal, Besan, Sattu, Makhana …) ----------
export const ProductBaseSchema = z.object({
  name: requiredText(80, 2),
  nameHi: optionalText(80),
  description: optionalText(500),
  hsnCode: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z
      .string()
      .regex(/^\d{4,8}$/, 'HSN codes are 4–8 digits')
      .optional(),
  ),
  gstRatePct: optionalNumber({ min: 0, max: 28 }),
  sortOrder: optionalNumber({ min: 0, max: 999, int: true }),
  isActive: z.boolean().default(true),
});
export const CreateProductSchema = ProductBaseSchema;
export type CreateProductInput = z.input<typeof CreateProductSchema>;
export const UpdateProductSchema = withoutDefaults(ProductBaseSchema).partial();

// ---------- Resource types (the variety / grade / stage under a product) ----------
export const ResourceTypeBaseSchema = z.object({
  productId: z
    .string({ message: 'Choose the main product' })
    .min(1, 'Choose the main product')
    .max(40),
  name: requiredText(100, 2),
  nameHi: optionalText(100),
  variety: optionalText(80),
  grade: optionalText(40),
  stage: z.enum(RESOURCE_STAGES),
  unit: z.enum(UNITS).default('KG'),
  packSizeKg: optionalNumber({ min: 0.05, max: 100 }),
  /** Quantity Agahani needs on hand for the current planning cycle. */
  requiredQuantity: requiredNumber({ min: 0, max: 100_000_000 }),
  /** Below this, the stock position turns "low". */
  reorderLevel: requiredNumber({ min: 0, max: 100_000_000 }),
  standardCostInr: optionalNumber({ min: 0, max: 1_000_000 }),
  sellingPriceInr: optionalNumber({ min: 0, max: 1_000_000 }),
  shelfLifeDays: optionalNumber({ min: 1, max: 3650, int: true }),
  giIndication: z.enum(GI_INDICATIONS).default('NONE'),
  qualitySpec: optionalText(1000),
  /** Exact commodity / variety names used by Agmarknet, for automatic mandi price sync. */
  agmarknetCommodity: optionalText(80),
  agmarknetVariety: optionalText(80),
  isActive: z.boolean().default(true),
});

const resourceTypeRules = (
  d: Partial<z.output<typeof ResourceTypeBaseSchema>>,
  ctx: z.RefinementCtx,
) => {
  if (d.stage === 'PACKED' && !d.packSizeKg) {
    ctx.addIssue({
      code: 'custom',
      path: ['packSizeKg'],
      message: 'Packed goods need a pack size',
    });
  }
  if (
    d.reorderLevel !== undefined &&
    d.requiredQuantity !== undefined &&
    d.requiredQuantity > 0 &&
    d.reorderLevel > d.requiredQuantity
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['reorderLevel'],
      message: 'Reorder level should not exceed the required quantity',
    });
  }
};

export const CreateResourceTypeSchema = ResourceTypeBaseSchema.superRefine(resourceTypeRules);
export type CreateResourceTypeInput = z.input<typeof CreateResourceTypeSchema>;
export const UpdateResourceTypeSchema = withoutDefaults(ResourceTypeBaseSchema)
  .partial()
  .superRefine(resourceTypeRules);
export type UpdateResourceTypeInput = z.input<typeof UpdateResourceTypeSchema>;

export const ResourceTypeQuerySchema = PaginationQuerySchema.extend({
  pageSize: z.coerce.number().int().min(1).max(200).default(100),
  productId: optionalId(),
  stage: optionalEnum(RESOURCE_STAGES),
  giIndication: optionalEnum(GI_INDICATIONS),
  belowReorder: booleanish(),
  includeInactive: booleanish(),
});
export type ResourceTypeQuery = z.output<typeof ResourceTypeQuerySchema>;

// ---------- Stock ledger ----------
export const CreateStockMovementSchema = z
  .object({
    resourceTypeId: z
      .string({ message: 'Choose a resource type' })
      .min(1, 'Choose a resource type')
      .max(40),
    type: z.enum(STOCK_MOVEMENT_TYPES),
    quantity: requiredNumber({ min: 0.001, max: 100_000_000 }),
    unitCostInr: optionalNumber({ min: 0, max: 1_000_000 }),
    storeId: optionalId(),
    sourceFarmerId: optionalId(),
    sourceFpoId: optionalId(),
    batchCode: optionalText(40),
    /** Printed large on the pack front: Agahani's trust device. */
    millingDate: optionalDate(),
    harvestSeason: optionalEnum(SEASONS),
    reference: optionalText(80),
    occurredAt: optionalDate(),
    notes: optionalText(500),
  })
  .superRefine((d, ctx) => {
    if (d.type === 'INWARD_FARMER' && !d.sourceFarmerId) {
      ctx.addIssue({
        code: 'custom',
        path: ['sourceFarmerId'],
        message: 'Choose the farmer it came from',
      });
    }
    if (d.type === 'INWARD_FPO' && !d.sourceFpoId) {
      ctx.addIssue({
        code: 'custom',
        path: ['sourceFpoId'],
        message: 'Choose the FPO it came from',
      });
    }
    if (d.type === 'PROCESSING_OUTPUT' && !d.millingDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['millingDate'],
        message: 'Milling output needs a milling date',
      });
    }
    if (d.millingDate && d.millingDate.getTime() > Date.now() + 86_400_000) {
      ctx.addIssue({
        code: 'custom',
        path: ['millingDate'],
        message: 'Milling date cannot be in the future',
      });
    }
  });
export type CreateStockMovementInput = z.input<typeof CreateStockMovementSchema>;

export const StockMovementQuerySchema = PaginationQuerySchema.extend({
  resourceTypeId: optionalId(),
  type: optionalEnum(STOCK_MOVEMENT_TYPES),
  storeId: optionalId(),
  from: optionalDate(),
  to: optionalDate(),
});
export type StockMovementQuery = z.output<typeof StockMovementQuerySchema>;

// ---------- Market prices (₹ per quintal, the Agmarknet convention) ----------
export const CreateMarketPriceSchema = z
  .object({
    resourceTypeId: z
      .string({ message: 'Choose a resource type' })
      .min(1, 'Choose a resource type')
      .max(40),
    market: requiredText(120, 2),
    district: optionalText(120),
    stateCode: stateCode(),
    minPriceInr: requiredNumber({ min: 0, max: 10_000_000 }),
    maxPriceInr: requiredNumber({ min: 0, max: 10_000_000 }),
    modalPriceInr: requiredNumber({ min: 0, max: 10_000_000 }),
    priceDate: requiredDate(),
    source: z.enum(PRICE_SOURCES).default('MANDI_VISIT'),
    notes: optionalText(500),
  })
  .superRefine((d, ctx) => {
    if (d.minPriceInr > d.maxPriceInr) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxPriceInr'],
        message: 'Max must be at least the min price',
      });
    }
    if (d.modalPriceInr < d.minPriceInr || d.modalPriceInr > d.maxPriceInr) {
      ctx.addIssue({
        code: 'custom',
        path: ['modalPriceInr'],
        message: 'Modal price must sit between min and max',
      });
    }
  });
export type CreateMarketPriceInput = z.input<typeof CreateMarketPriceSchema>;

export const MarketPriceQuerySchema = PaginationQuerySchema.extend({
  resourceTypeId: optionalId(),
  stateCode: optionalStateCode(),
  source: optionalEnum(PRICE_SOURCES),
  from: optionalDate(),
  to: optionalDate(),
});
export type MarketPriceQuery = z.output<typeof MarketPriceQuerySchema>;
