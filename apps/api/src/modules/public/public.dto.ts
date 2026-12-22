import { createZodDto } from 'nestjs-zod';
import {
  CreateEnquirySchema,
  CreateFarmerStorySchema,
  CreateLabReportSchema,
  CreateLeadSchema,
  CreateReviewSchema,
  DeliveryZoneSchema,
  EnquiryQuerySchema,
  LeadQuerySchema,
  PublicLabReportsQuerySchema,
  PublicReviewsQuerySchema,
  ServiceabilityQuerySchema,
  UpdateEnquirySchema,
  UpdateLeadSchema,
  UpdateLeadSheetConfigSchema,
} from '@agahani/shared';

export class CreateEnquiryDto extends createZodDto(CreateEnquirySchema) {}
export class UpdateEnquiryDto extends createZodDto(UpdateEnquirySchema) {}
export class EnquiryQueryDto extends createZodDto(EnquiryQuerySchema) {}

export class CreateLeadDto extends createZodDto(CreateLeadSchema) {}
export class UpdateLeadDto extends createZodDto(UpdateLeadSchema) {}
export class LeadQueryDto extends createZodDto(LeadQuerySchema) {}
export class ServiceabilityQueryDto extends createZodDto(ServiceabilityQuerySchema) {}
export class PublicLabReportsQueryDto extends createZodDto(PublicLabReportsQuerySchema) {}
export class PublicReviewsQueryDto extends createZodDto(PublicReviewsQuerySchema) {}

export class DeliveryZoneDto extends createZodDto(DeliveryZoneSchema) {}
export class CreateLabReportDto extends createZodDto(CreateLabReportSchema) {}
export class CreateReviewDto extends createZodDto(CreateReviewSchema) {}
export class CreateFarmerStoryDto extends createZodDto(CreateFarmerStorySchema) {}
export class UpdateLeadSheetConfigDto extends createZodDto(UpdateLeadSheetConfigSchema) {}
