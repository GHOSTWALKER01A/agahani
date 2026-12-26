import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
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

  /** Meta asks this once, when the address is entered in its console. */
  @Public()
  @Get('webhooks/whatsapp')
  @Header('Content-Type', 'text/plain')
  whatsappChallenge(@Query() query: Record<string, unknown>) {
    return this.svc.answerWhatsappChallenge(query);
  }

  @Public()
  @Post('webhooks/whatsapp')
  @HttpCode(200)
  whatsappWebhook(
    @Body() body: unknown,
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});
    return this.svc.receiveWhatsapp(body, { rawBody, signature });
  }

  @Public()
  @Post('webhooks/sms')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async smsWebhook(
    @Body() body: unknown,
    @Req() req: Request,
    @Headers('x-twilio-signature') signature?: string,
  ) {
    // Twilio signs the public address. The proxy in front turns /backend into /api/v1.
    const path = req.originalUrl;
    const urls = [path, path.replace(/^\/api\/v1\//, '/backend/')].map(
      (p) => `${req.protocol}://${req.get('host') ?? ''}${p}`,
    );
    await this.svc.receiveSms(body, { urls, signature });
    return '<Response/>'; // no automatic answer
  }
}
