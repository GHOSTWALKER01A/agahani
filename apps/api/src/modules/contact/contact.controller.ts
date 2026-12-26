import { Body, Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../core/security/decorators/public.decorator';
import { Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ContactService } from './contact.service';
import { VoiceCallsService } from './voice-calls.service';
import {
  ContactRefDto,
  InviteToCallDto,
  SendDirectMessageDto,
  StartVoiceCallDto,
} from './contact.dto';

/** One-to-one calls and messages from the Farmers and Leads rows. */
@ApiTags('contact')
@Controller()
export class ContactController {
  constructor(
    private readonly contact: ContactService,
    private readonly calls: VoiceCallsService,
  ) {}

  // Above contact/:party/:id, which would match it too.
  @Roles(...WRITERS)
  @Get('contact/calls/:id')
  @Header('Cache-Control', 'no-store')
  callStatus(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.calls.status(id, user);
  }

  @Roles(...WRITERS)
  @Get('contact/:party/:id')
  options(@Param() ref: ContactRefDto) {
    return this.contact.options(ref);
  }

  @Roles(...WRITERS)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('contact/messages')
  @HttpCode(200)
  send(@Body() dto: SendDirectMessageDto, @CurrentUser() user: AuthUser) {
    return this.contact.sendMessage(dto, user);
  }

  @Roles(...WRITERS)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('contact/calls')
  @Header('Cache-Control', 'no-store')
  startCall(@Body() dto: StartVoiceCallDto, @CurrentUser() user: AuthUser) {
    return this.calls.start(dto, user);
  }

  @Roles(...WRITERS)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('contact/calls/:id/invite')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  invite(@Param('id') id: string, @Body() dto: InviteToCallDto, @CurrentUser() user: AuthUser) {
    return this.calls.invite(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post('contact/calls/:id/end')
  @HttpCode(200)
  endCall(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.calls.end(id, user);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('public/call/:token')
  @Header('Cache-Control', 'no-store')
  inspectCall(@Param('token') token: string) {
    return this.calls.inspectLink(token);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('public/call/:token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  answerCall(@Param('token') token: string) {
    return this.calls.answer(token);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('public/call/:token/end')
  @HttpCode(200)
  leaveCall(@Param('token') token: string) {
    return this.calls.hangUp(token);
  }
}
