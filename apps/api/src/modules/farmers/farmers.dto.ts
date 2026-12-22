import { createZodDto } from 'nestjs-zod';
import {
  BulkCsvImportSchema,
  CreateDataSubjectRequestSchema,
  CreateFarmerSchema,
  FarmerQuerySchema,
  LookupPhoneQuerySchema,
  RecordConsentWithdrawalSchema,
  RevealBankAccountSchema,
  UpdateDataSubjectRequestSchema,
  UpdateFarmerSchema,
} from '@agahani/shared';

export class CreateFarmerDto extends createZodDto(CreateFarmerSchema) {}
export class UpdateFarmerDto extends createZodDto(UpdateFarmerSchema) {}
export class FarmerQueryDto extends createZodDto(FarmerQuerySchema) {}
export class LookupPhoneQueryDto extends createZodDto(LookupPhoneQuerySchema) {}
export class RevealBankAccountDto extends createZodDto(RevealBankAccountSchema) {}
export class RecordConsentWithdrawalDto extends createZodDto(RecordConsentWithdrawalSchema) {}
export class CreateDataSubjectRequestDto extends createZodDto(CreateDataSubjectRequestSchema) {}
export class UpdateDataSubjectRequestDto extends createZodDto(UpdateDataSubjectRequestSchema) {}
export class BulkCsvImportDto extends createZodDto(BulkCsvImportSchema) {}
