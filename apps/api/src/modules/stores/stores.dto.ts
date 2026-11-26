import { createZodDto } from 'nestjs-zod';
import { CreateStoreSchema, StoreQuerySchema, UpdateStoreSchema } from '@agahani/shared';

export class CreateStoreDto extends createZodDto(CreateStoreSchema) {}
export class UpdateStoreDto extends createZodDto(UpdateStoreSchema) {}
export class StoreQueryDto extends createZodDto(StoreQuerySchema) {}
