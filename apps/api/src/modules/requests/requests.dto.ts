import { createZodDto } from 'nestjs-zod';
import {
  AddRequestCommentSchema,
  AssignRequestSchema,
  ChangeRequestStatusSchema,
  CreateRequestSchema,
  RequestQuerySchema,
  UpdateRequestSchema,
} from '@agahani/shared';

export class CreateRequestDto extends createZodDto(CreateRequestSchema) {}
export class UpdateRequestDto extends createZodDto(UpdateRequestSchema) {}
export class ChangeRequestStatusDto extends createZodDto(ChangeRequestStatusSchema) {}
export class AssignRequestDto extends createZodDto(AssignRequestSchema) {}
export class AddRequestCommentDto extends createZodDto(AddRequestCommentSchema) {}
export class RequestQueryDto extends createZodDto(RequestQuerySchema) {}
