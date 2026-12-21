import { createZodDto } from 'nestjs-zod';
import {
  AssistanceQuerySchema,
  CreateAssistanceSchema,
  RecordRepaymentSchema,
  UpdateAssistanceSchema,
} from '@agahani/shared';

export class CreateAssistanceDto extends createZodDto(CreateAssistanceSchema) {}
export class UpdateAssistanceDto extends createZodDto(UpdateAssistanceSchema) {}
export class RecordRepaymentDto extends createZodDto(RecordRepaymentSchema) {}
export class AssistanceQueryDto extends createZodDto(AssistanceQuerySchema) {}
