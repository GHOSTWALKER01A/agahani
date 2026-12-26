import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../core/security/decorators/public.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { AuthService } from './auth.service';
import { RequestOtpDto, VerifyOtpDto } from './auth.dto';
import { REFRESH_COOKIE } from '../../core/security/auth-cookies';
import { TokenService } from './token.service';

const client = (req: Request) => ({ ip: req.ip, userAgent: req.headers['user-agent'] });
const refreshCookie = (req: Request) => {
  // cookie-parser turns a value starting with "j:" into an object.
  const value = (req.cookies as Record<string, unknown> | undefined)?.[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
  ) {}

  /** Which of email and SMS this server can send codes by. */
  @Public()
  @Get('options')
  options() {
    return this.auth.options();
  }

  /** Step 1: send a 6-digit code by email (Nodemailer) or SMS (Twilio). */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() dto: RequestOtpDto, @Req() req: Request) {
    return this.auth.requestOtp(dto, req.ip);
  }

  /** Step 2: verify the code; sets httpOnly access + refresh cookies. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.verifyOtp(dto, res, client(req), refreshCookie(req));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.refresh(refreshCookie(req), res, client(req));
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.logout(refreshCookie(req), res);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  /** The devices the signed-in person is signed in on. */
  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.tokens.list(user.id, user.sessionId);
  }

  /** Signs out every device except this one. */
  @Delete('sessions')
  async endOtherSessions(@CurrentUser() user: AuthUser) {
    return { ended: await this.tokens.revokeSessions(user.id, { except: user.sessionId }) };
  }

  @Delete('sessions/:id')
  async endSession(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const ended = await this.tokens.revokeSessions(user.id, { only: id });
    if (!ended) throw new NotFoundException('That device is already signed out');
    return { ended };
  }
}
