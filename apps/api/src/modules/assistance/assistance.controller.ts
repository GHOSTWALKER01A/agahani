import { Body, Controller, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { AssistanceService } from './assistance.service';
import {
  AssistanceQueryDto,
  CreateAssistanceDto,
  RecordRepaymentDto,
  UpdateAssistanceDto,
} from './assistance.dto';

@ApiTags('assistance')
@Controller('assistance')
export class AssistanceController {
  constructor(private readonly assistance: AssistanceService) {}

  @Get()
  findAll(@Query() query: AssistanceQueryDto) {
    return this.assistance.findAll(query);
  }

  @Get('summary')
  summary(@Query() query: AssistanceQueryDto) {
    return this.assistance.summary(query);
  }

  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="agahani-assistance-audit.csv"')
  export(@Query() query: AssistanceQueryDto) {
    return this.assistance.exportCsv(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.assistance.findOne(id);
  }

  @Roles(...WRITERS)
  @Post()
  create(@Body() dto: CreateAssistanceDto, @CurrentUser() user: AuthUser) {
    return this.assistance.create(dto, user);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAssistanceDto, @CurrentUser() user: AuthUser) {
    return this.assistance.update(id, dto, user);
  }

  @Roles(...ADMINS)
  @Post(':id/verify')
  verify(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assistance.verify(id, user);
  }

  @Roles(...WRITERS)
  @Post(':id/repayments')
  repay(@Param('id') id: string, @Body() dto: RecordRepaymentDto, @CurrentUser() user: AuthUser) {
    return this.assistance.recordRepayment(id, dto, user);
  }
}
