import { createZodDto } from 'nestjs-zod';
import {
  CreateMarketPriceSchema,
  CreateProductSchema,
  CreateResourceTypeSchema,
  CreateStockMovementSchema,
  MarketPriceQuerySchema,
  ResourceTypeQuerySchema,
  StockMovementQuerySchema,
  StoreTransferSchema,
  UpdateProductSchema,
  UpdateResourceTypeSchema,
} from '@agahani/shared';

export class CreateProductDto extends createZodDto(CreateProductSchema) {}
export class UpdateProductDto extends createZodDto(UpdateProductSchema) {}
export class CreateResourceTypeDto extends createZodDto(CreateResourceTypeSchema) {}
export class UpdateResourceTypeDto extends createZodDto(UpdateResourceTypeSchema) {}
export class ResourceTypeQueryDto extends createZodDto(ResourceTypeQuerySchema) {}
export class CreateStockMovementDto extends createZodDto(CreateStockMovementSchema) {}
export class StockMovementQueryDto extends createZodDto(StockMovementQuerySchema) {}
export class CreateMarketPriceDto extends createZodDto(CreateMarketPriceSchema) {}
export class MarketPriceQueryDto extends createZodDto(MarketPriceQuerySchema) {}
export class StoreTransferDto extends createZodDto(StoreTransferSchema) {}
