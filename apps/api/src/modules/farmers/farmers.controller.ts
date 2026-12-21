import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { FarmersService } from './farmers.service';
import {
  BulkCsvImportDto,
  CreateDataSubjectRequestDto,
  CreateFarmerDto,
  FarmerQueryDto,
  LookupPhoneQueryDto,
  RecordConsentWithdrawalDto,
  RevealBankAccountDto,
  UpdateDataSubjectRequestDto,
  UpdateFarmerDto,
} from './farmers.dto';

@ApiTags('farmers')
@Controller('farmers')
export class FarmersController {
  constructor(private readonly farmers: FarmersService) {}

  @Get()
  findAll(@Query() query: FarmerQueryDto) {
    return this.farmers.findAll(query);
  }

  @Get('import/template')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="agahani-farmers-import-template.csv"')
  importTemplate() {
    return this.farmers.farmerImportTemplate();
  }

  @Roles(...WRITERS)
  @Post('import/preview')
  previewImport(@Body() dto: BulkCsvImportDto) {
    return this.farmers.previewFarmerImport(dto);
  }

  @Roles(...WRITERS)
  @Post('import/commit')
  commitImport(@Body() dto: BulkCsvImportDto, @CurrentUser() user: AuthUser) {
    return this.farmers.commitFarmerImport(dto, user);
  }

  @Roles(...ADMINS)
  @Get('dsr/list')
  listDsr() {
    return this.farmers.listDsr();
  }

  @Roles(...WRITERS)
  @Post('dsr')
  createDsr(@Body() dto: CreateDataSubjectRequestDto, @CurrentUser() user: AuthUser) {
    return this.farmers.createDsr(dto, user);
  }

  @Roles(...ADMINS)
  @Patch('dsr/:dsrId')
  updateDsr(
    @Param('dsrId') dsrId: string,
    @Body() dto: UpdateDataSubjectRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.farmers.updateDsr(dsrId, dto, user);
  }

  @Roles(...WRITERS)
  @Get('lookup')
  lookupByPhone(@Query() q: LookupPhoneQueryDto, @CurrentUser() user: AuthUser) {
    return this.farmers.lookupByPhone(q.phone, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.farmers.findOne(id);
  }

  @Roles(...WRITERS)
  @Post()
  create(@Body() dto: CreateFarmerDto, @CurrentUser() user: AuthUser) {
    return this.farmers.create(dto, user);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFarmerDto, @CurrentUser() user: AuthUser) {
    return this.farmers.update(id, dto, user);
  }

  @Roles(...ADMINS)
  @Post(':id/bank-account/reveal')
  reveal(
    @Param('id') id: string,
    @Body() dto: RevealBankAccountDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.farmers.revealBankAccount(id, user, dto.reason);
  }

  @Roles(...WRITERS)
  @Post(':id/consent-withdraw')
  withdrawConsent(
    @Param('id') id: string,
    @Body() dto: RecordConsentWithdrawalDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.farmers.withdrawConsent(id, dto.reason, user);
  }

  @Roles(...ADMINS)
  @Post(':id/erase')
  erase(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.farmers.eraseFarmer(id, user);
  }

  @Roles(...ADMINS)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.farmers.remove(id, user);
  }
}
