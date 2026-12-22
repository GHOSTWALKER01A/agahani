import { createZodDto } from 'nestjs-zod';
import {
  CreateProcurementLotSchema,
  ProcurementQuerySchema,
  UpdatePayoutStatusSchema,
} from '@agahani/shared';

export class CreateProcurementLotDto extends createZodDto(CreateProcurementLotSchema) {}
export class ProcurementQueryDto extends createZodDto(ProcurementQuerySchema) {}
export class UpdatePayoutStatusDto extends createZodDto(UpdatePayoutStatusSchema) {}
