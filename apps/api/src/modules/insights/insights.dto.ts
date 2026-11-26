import { createZodDto } from 'nestjs-zod';
import {
  AskInsightsSchema,
  ImportAreaIndicatorsSchema,
  SaveExpansionScenarioSchema,
  WhereNextQuerySchema,
} from '@agahani/shared';

export class WhereNextQueryDto extends createZodDto(WhereNextQuerySchema) {}
export class SaveExpansionScenarioDto extends createZodDto(SaveExpansionScenarioSchema) {}
export class AskInsightsDto extends createZodDto(AskInsightsSchema) {}
export class ImportAreaIndicatorsDto extends createZodDto(ImportAreaIndicatorsSchema) {}
