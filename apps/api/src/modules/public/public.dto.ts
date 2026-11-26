import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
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

export const UpdateLeadSheetConfigSchema = z.object({
  provider: z.enum(['GOOGLE_SHEETS', 'MICROSOFT_365', 'LOCAL_XLSX']).optional(),
  sheetUrl: z.string().max(400).optional(),
  sheetId: z.string().max(180).optional(),
  sheetTab: z.string().min(1).max(60).optional(),
  ms365TableName: z.string().min(1).max(80).optional(),
  autoSnapshotXlsx: z.boolean().optional(),
});

export class UpdateLeadSheetConfigDto extends createZodDto(UpdateLeadSheetConfigSchema) {}
