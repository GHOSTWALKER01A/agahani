import { createZodDto } from 'nestjs-zod';
import {
  CreateProcurementLotSchema,
  ProcurementQuerySchema,
  PROCUREMENT_PAYOUT_STATUSES,
} from '@agahani/shared';
import { z } from 'zod';

export class CreateProcurementLotDto extends createZodDto(CreateProcurementLotSchema) {}
export class ProcurementQueryDto extends createZodDto(ProcurementQuerySchema) {}
export class UpdatePayoutStatusDto extends createZodDto(
  z.object({ payoutStatus: z.enum(PROCUREMENT_PAYOUT_STATUSES) }),
) {}
