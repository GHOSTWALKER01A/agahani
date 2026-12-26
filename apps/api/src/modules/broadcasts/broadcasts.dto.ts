import { createZodDto } from 'nestjs-zod';
import {
  BroadcastApprovalSchema,
  BroadcastListQuerySchema,
  CreateBroadcastSchema,
  PreviewBroadcastSchema,
} from '@agahani/shared';

export class PreviewBroadcastDto extends createZodDto(PreviewBroadcastSchema) {}
export class CreateBroadcastDto extends createZodDto(CreateBroadcastSchema) {}
export class BroadcastApprovalDto extends createZodDto(BroadcastApprovalSchema) {}
export class BroadcastListQueryDto extends createZodDto(BroadcastListQuerySchema) {}
