import { createZodDto } from 'nestjs-zod';
import {
  BulkCsvImportSchema,
  CreateFpoSchema,
  FpoQuerySchema,
  UpdateFpoSchema,
} from '@agahani/shared';

export class CreateFpoDto extends createZodDto(CreateFpoSchema) {}
export class UpdateFpoDto extends createZodDto(UpdateFpoSchema) {}
export class FpoQueryDto extends createZodDto(FpoQuerySchema) {}
export class BulkFpoImportDto extends createZodDto(BulkCsvImportSchema) {}
