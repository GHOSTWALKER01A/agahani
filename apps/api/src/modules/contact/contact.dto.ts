import { createZodDto } from 'nestjs-zod';
import {
  ContactRefSchema,
  InviteToCallSchema,
  SendDirectMessageSchema,
  StartVoiceCallSchema,
} from '@agahani/shared';

export class ContactRefDto extends createZodDto(ContactRefSchema) {}
export class SendDirectMessageDto extends createZodDto(SendDirectMessageSchema) {}
export class StartVoiceCallDto extends createZodDto(StartVoiceCallSchema) {}
export class InviteToCallDto extends createZodDto(InviteToCallSchema) {}
