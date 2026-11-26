import { createZodDto } from 'nestjs-zod';
import {
  CaptureLocationSchema,
  CreateCollectionPointSchema,
  CreateFarmParcelSchema,
  CreateMandiSchema,
  ImportParcelGeometrySchema,
  LookupPhoneQuerySchema,
  MapFeaturesQuerySchema,
  RegionQuerySchema,
  RequestShareLocationSchema,
  SubmitPublicLocationSchema,
  UpdateDashboardSettingsSchema,
} from '@agahani/shared';

export class RegionQueryDto extends createZodDto(RegionQuerySchema) {}
export class CreateMandiDto extends createZodDto(CreateMandiSchema) {}
export class CreateCollectionPointDto extends createZodDto(CreateCollectionPointSchema) {}
export class MapFeaturesQueryDto extends createZodDto(MapFeaturesQuerySchema) {}
export class CaptureLocationDto extends createZodDto(CaptureLocationSchema) {}
export class RequestShareLocationDto extends createZodDto(RequestShareLocationSchema) {}
export class SubmitPublicLocationDto extends createZodDto(SubmitPublicLocationSchema) {}
export class CreateFarmParcelDto extends createZodDto(CreateFarmParcelSchema) {}
export class ImportParcelGeometryDto extends createZodDto(ImportParcelGeometrySchema) {}
export class LookupPhoneQueryDto extends createZodDto(LookupPhoneQuerySchema) {}
export class UpdateDashboardSettingsDto extends createZodDto(UpdateDashboardSettingsSchema) {}
