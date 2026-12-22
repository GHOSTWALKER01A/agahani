import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ProcurementService } from './procurement.service';
import {
  CreateProcurementLotDto,
  ProcurementQueryDto,
  UpdatePayoutStatusDto,
} from './procurement.dto';

@ApiTags('procurement')
@Controller('procurement')
export class ProcurementController {
  constructor(private readonly procurement: ProcurementService) {}

  @Get('lots')
  listLots(@Query() query: ProcurementQueryDto) {
    return this.procurement.listLots(query);
  }

  @Roles(...WRITERS)
  @Post('lots')
  createLot(@Body() dto: CreateProcurementLotDto, @CurrentUser() user: AuthUser) {
    return this.procurement.createLot(dto, user);
  }

  @Roles(...ADMINS)
  @Patch('lots/:id/payout')
  updatePayout(
    @Param('id') id: string,
    @Body() dto: UpdatePayoutStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.procurement.updatePayoutStatus(id, dto, user);
  }
}
