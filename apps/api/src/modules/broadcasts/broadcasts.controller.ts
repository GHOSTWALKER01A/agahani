import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../core/security/decorators/public.decorator';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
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
  approve(
    @Param('id') id: string,
    @Body() dto: BroadcastApprovalDto,
    @CurrentUser() user: AuthUser,
  ) {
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
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});
    return this.svc.handleInboundWebhook(
      { ...dto, channel: 'WHATSAPP' },
      { rawBody, signatureHeader: signature },
    );
  }

  @Public()
  @Post('webhooks/sms')
  @HttpCode(200)
  smsWebhook(
    @Body() dto: InboundWebhookDto,
    @Req() req: Request,
    @Headers('x-twilio-signature') twilioSignature?: string,
  ) {
    const requestUrl = `${req.protocol}://${req.get('host') ?? ''}${req.originalUrl}`;
    const bodyParams = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      string
    >;
    return this.svc.handleInboundWebhook(
      { ...dto, channel: 'SMS' },
      { twilioSignature, requestUrl, bodyParams },
    );
  }
}
