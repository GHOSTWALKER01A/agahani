import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { ADMINS, Roles, WRITERS } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { BroadcastsService } from './broadcasts.service';
import {
  BroadcastApprovalDto,
  BroadcastListQueryDto,
  CreateBroadcastDto,
  InboundWebhookDto,
  PreviewBroadcastDto,
} from './broadcasts.dto';

@ApiTags('broadcasts')
@Controller()
export class BroadcastsController {
  constructor(private readonly svc: BroadcastsService) {}

  @Get('broadcasts')
  list(@Query() q: BroadcastListQueryDto) {
    return this.svc.list(q);
  }

  @Roles(...WRITERS)
  @Post('broadcasts/preview')
  @HttpCode(200)
  preview(@Body() dto: PreviewBroadcastDto) {
    return this.svc.preview(dto);
  }

  @Roles(...WRITERS)
  @Post('broadcasts')
  create(@Body() dto: CreateBroadcastDto, @CurrentUser() user: AuthUser) {
    return this.svc.create(dto, user);
  }

  @Roles(...ADMINS)
  @Post('broadcasts/:id/approve')
  approve(@Param('id') id: string, @Body() dto: BroadcastApprovalDto, @CurrentUser() user: AuthUser) {
    return this.svc.approve(id, dto, user);
  }

  @Get('broadcasts/:id/recipients')
  recipients(@Param('id') id: string) {
    return this.svc.recipients(id);
  }

  @Get('inbound-messages')
  inbox() {
    return this.svc.listInboundInbox();
  }

  @Public()
  @Post('webhooks/whatsapp')
  @HttpCode(200)
  whatsappWebhook(
    @Body() dto: InboundWebhookDto,
    @Req() req: Request,
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    return this.svc.handleInboundWebhook({ ...dto, channel: 'WHATSAPP' }, JSON.stringify(req.body ?? {}), signature);
  }

  @Public()
  @Post('webhooks/sms')
  @HttpCode(200)
  smsWebhook(@Body() dto: InboundWebhookDto) {
    return this.svc.handleInboundWebhook({ ...dto, channel: 'SMS' });
  }
}
