import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { InsightsService } from './insights.service';
import {
  AskInsightsDto,
  ImportAreaIndicatorsDto,
  SaveExpansionScenarioDto,
  WhereNextQueryDto,
} from './insights.dto';

@ApiTags('insights')
@Controller()
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('farmers/:id/insights')
  @ApiQuery({ name: 'recompute', required: false, enum: ['true', 'false'] })
  farmerInsights(@Param('id') id: string, @Query('recompute') recompute?: string) {
    return this.insights.computeAndGetFarmerInsights(id, recompute === 'true');
  }

  @Get('insights/segments')
  segments() {
    return this.insights.getSegmentSummary();
  }

  @Get('insights/where-next')
  whereNext(@Query() q: WhereNextQueryDto) {
    return this.insights.whereNext(q);
  }

  @Roles(...WRITERS)
  @Post('insights/scenarios')
  saveScenario(@Body() dto: SaveExpansionScenarioDto, @CurrentUser() user: AuthUser) {
    return this.insights.saveScenario(dto, user);
  }

  @Roles(...WRITERS)
  @Post('insights/ask')
  ask(@Body() dto: AskInsightsDto) {
    return this.insights.askWhereNext(dto);
  }

  @Roles(...ADMINS)
  @Post('area-indicators/import')
  importIndicators(@Body() dto: ImportAreaIndicatorsDto, @CurrentUser() user: AuthUser) {
    return this.insights.importIndicators(dto, user);
  }
}
