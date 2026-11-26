import { createZodDto } from 'nestjs-zod';
import {
  BroadcastApprovalSchema,
  BroadcastListQuerySchema,
  CreateBroadcastSchema,
  InboundWebhookSchema,
  PreviewBroadcastSchema,
} from '@agahani/shared';

export class PreviewBroadcastDto extends createZodDto(PreviewBroadcastSchema) {}
export class CreateBroadcastDto extends createZodDto(CreateBroadcastSchema) {}
export class BroadcastApprovalDto extends createZodDto(BroadcastApprovalSchema) {}
export class BroadcastListQueryDto extends createZodDto(BroadcastListQuerySchema) {}
export class InboundWebhookDto extends createZodDto(InboundWebhookSchema) {}
