import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { Roles, WRITERS } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { LeadSyncService } from './lead-sync.service';
import { PublicService } from './public.service';
import {
  CreateEnquiryDto,
  CreateFarmerStoryDto,
  CreateLabReportDto,
  CreateLeadDto,
  CreateReviewDto,
  DeliveryZoneDto,
  EnquiryQueryDto,
  LeadQueryDto,
  PublicLabReportsQueryDto,
  PublicReviewsQueryDto,
  ServiceabilityQueryDto,
  UpdateEnquiryDto,
  UpdateLeadDto,
  UpdateLeadSheetConfigDto,
} from './public.dto';

/** Read-only data and household lead capture for agahani.in. */
@ApiTags('public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly svc: PublicService) {}

  @Get('stores')
  stores() {
    return this.svc.stores();
  }

  @Get('network')
  network() {
    return this.svc.network();
  }

  @Get('products')
  products() {
    return this.svc.products();
  }

  @Get('serviceability')
  serviceability(@Query() query: ServiceabilityQueryDto) {
    return this.svc.serviceability(query.pincode);
  }

  @Get('delivery-zones')
  deliveryZones() {
    return this.svc.deliveryZones();
  }

  @Get('lab-reports')
  labReports(@Query() query: PublicLabReportsQueryDto) {
    return this.svc.labReports(query);
  }

  @Get('lab-reports/:batch')
  labReportByBatch(@Param('batch') batch: string) {
    return this.svc.labReportByBatch(batch);
  }

  @Get('reviews')
  reviews(@Query() query: PublicReviewsQueryDto) {
    return this.svc.reviews(query);
  }

  @Get('farmers')
  farmerStories(@Query('district') district?: string, @Query('crop') crop?: string) {
    return this.svc.farmerStories(district, crop);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('leads')
  @HttpCode(201)
  createLead(@Body() dto: CreateLeadDto, @Req() req: Request) {
    return this.svc.createLead(dto, req.ip);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('enquiries')
  @HttpCode(201)
  enquire(@Body() dto: CreateEnquiryDto, @Req() req: Request) {
    return this.svc.createEnquiry(dto, req.ip);
  }
}

@ApiTags('enquiries')
@Controller('enquiries')
export class EnquiriesController {
  constructor(private readonly svc: PublicService) {}

  @Get()
  list(@Query() query: EnquiryQueryDto) {
    return this.svc.listEnquiries(query);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateEnquiryDto, @CurrentUser() user: AuthUser) {
    return this.svc.updateEnquiry(id, dto, user);
  }
}

@ApiTags('leads')
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly svc: PublicService,
    private readonly leadSync: LeadSyncService,
  ) {}

  @Get()
  list(@Query() query: LeadQueryDto) {
    return this.svc.listLeads(query);
  }

  @Get('analytics')
  analytics() {
    return this.svc.leadAnalytics();
  }

  @Get('sync/status')
  syncStatus() {
    return this.leadSync.getSyncStatus();
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Patch('sync/config')
  saveSyncConfig(@Body() dto: UpdateLeadSheetConfigDto, @CurrentUser() user: AuthUser) {
    return this.leadSync.saveSyncConfig(dto, user.name);
  }

  @Roles(...WRITERS)
  @Post('sync/test')
  testSync() {
    return this.leadSync.testConnection();
  }

  @Roles(...WRITERS)
  @Post('sync/retry')
  retrySync() {
    return this.leadSync.retryUnsyncedLeads();
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post('sync/rebuild')
  rebuildSync() {
    return this.leadSync.rebuildSpreadsheet();
  }

  @Roles(...WRITERS)
  @Post('sync/format')
  formatSyncSheet() {
    return this.leadSync.formatConnectedSpreadsheet();
  }

  @Get('export.xlsx')
  async exportXlsx(@Res({ passthrough: false }) res: Response) {
    const buffer = await this.leadSync.buildLeadsWorkbookBuffer();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="agahani-leads-${dateStamp}.xlsx"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateLeadDto, @CurrentUser() user: AuthUser) {
    return this.svc.updateLead(id, dto, user);
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete(':id')
  erase(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.svc.eraseLead(id, user);
  }

  @Roles(...WRITERS)
  @Post('delivery-zones')
  upsertZone(@Body() dto: DeliveryZoneDto, @CurrentUser() user: AuthUser) {
    return this.svc.upsertDeliveryZone(dto, user);
  }

  @Roles(...WRITERS)
  @Post('lab-reports')
  upsertLabReport(@Body() dto: CreateLabReportDto, @CurrentUser() user: AuthUser) {
    return this.svc.createLabReport(dto, user);
  }

  @Roles(...WRITERS)
  @Post('reviews')
  createReview(@Body() dto: CreateReviewDto, @CurrentUser() user: AuthUser) {
    return this.svc.createReview(dto, user);
  }

  @Roles(...WRITERS)
  @Post('farmer-stories')
  upsertFarmerStory(@Body() dto: CreateFarmerStoryDto, @CurrentUser() user: AuthUser) {
    return this.svc.createFarmerStory(dto, user);
  }
}
