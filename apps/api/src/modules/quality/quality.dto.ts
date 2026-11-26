import { createZodDto } from 'nestjs-zod';
import {
  ConfirmLabDocumentSchema,
  CreateLabDocumentSchema,
  CreateLabSchema,
  CreateQualityLimitSchema,
} from '@agahani/shared';

export class CreateLabDto extends createZodDto(CreateLabSchema) {}
export class CreateQualityLimitDto extends createZodDto(CreateQualityLimitSchema) {}
export class CreateLabDocumentDto extends createZodDto(CreateLabDocumentSchema) {}
export class ConfirmLabDocumentDto extends createZodDto(ConfirmLabDocumentSchema) {}
