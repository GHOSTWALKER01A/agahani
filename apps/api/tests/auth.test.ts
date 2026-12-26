import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { of } from 'rxjs';
import { Logger, UnauthorizedException } from '@nestjs/common';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { validateEnv, type Env } from '../src/core/config/env';
import type { PrismaService } from '../src/core/database/prisma.service';
import { IdempotencyInterceptor } from '../src/core/http/interceptors/idempotency.interceptor';
import type { ActiveSessionCache } from '../src/core/security/active-session.cache';
import { JwtAuthGuard } from '../src/core/security/guards/jwt-auth.guard';
import { describeDeliveryError, isTemporary } from '../src/integrations/messaging/delivery-error';
import { SmsService } from '../src/integrations/messaging/sms.service';

Logger.overrideLogger(false);

const hex = (c: string) => c.repeat(32);
const TWILIO = {
  TWILIO_ACCOUNT_SID: `AC${hex('a')}`,
  TWILIO_API_KEY_SID: `SK${hex('b')}`,
  TWILIO_API_KEY_SECRET: 'key-secret',
  TWILIO_VERIFY_SERVICE_SID: `VA${hex('c')}`,
};

function mockConfig(values: Partial<Env>): ConfigService<Env, true> {
  return { get: (key: keyof Env) => values[key] } as unknown as ConfigService<Env, true>;
}

interface TwilioRequest {
  uri: string;
  username: string;
  data: Record<string, string>;
}

/** The real SmsService and Twilio SDK; only the HTTP call is replaced. */
function smsWith(respond: () => { statusCode: number; body: object }, env: Partial<Env> = TWILIO) {
  const sms = new SmsService(mockConfig(env));
  const requests: TwilioRequest[] = [];
  const { client } = sms as unknown as { client: { _httpClient: unknown } };
  client._httpClient = {
    request: async (request: TwilioRequest) => {
      requests.push(request);
      return respond();
    },
  };
  return { sms, requests };
}

describe('Twilio Verify', () => {
  it('sends to the Indian number with the API key', async () => {
    const { sms, requests } = smsWith(() => ({ statusCode: 201, body: { status: 'pending' } }));
    await sms.startVerification('9876543210');
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.username, TWILIO.TWILIO_API_KEY_SID);
    assert.ok(requests[0]?.uri.endsWith(`/v2/Services/VA${hex('c')}/Verifications`));
    assert.deepEqual(requests[0]?.data, { To: '+919876543210', Channel: 'sms' });
  });

  it('tells wrong, expired and exhausted codes apart', async () => {
    const check = (statusCode: number, body: object) =>
      smsWith(() => ({ statusCode, body })).sms.checkVerification('9876543210', '123456');
    assert.equal(await check(201, { status: 'approved' }), 'approved');
    assert.equal(await check(201, { status: 'pending' }), 'wrong');
    assert.equal(await check(404, { status: 404, code: 20404, message: 'not found' }), 'expired');
    assert.equal(await check(429, { status: 429, code: 60202, message: 'max' }), 'exhausted');
  });

  it('does not call a code wrong when Twilio could not check it', async () => {
    for (const [statusCode, code] of [
      [401, 20003],
      [429, 20429],
      [503, 20503],
    ] as const) {
      const { sms } = smsWith(() => ({ statusCode, body: { status: statusCode, code } }));
      await assert.rejects(sms.checkVerification('9876543210', '123456'));
    }
  });

  it('still accepts the account auth token', async () => {
    const { sms, requests } = smsWith(() => ({ statusCode: 201, body: { sid: 'SM1' } }), {
      TWILIO_ACCOUNT_SID: TWILIO.TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN: 'token',
      TWILIO_FROM_NUMBER: '+14155550100',
    });
    assert.equal(sms.usesVerify, false);
    assert.deepEqual(await sms.send('9876543210', 'hi'), { messageId: 'SM1', simulated: false });
    assert.equal(requests[0]?.username, TWILIO.TWILIO_ACCOUNT_SID);
  });
});

describe('delivery errors', () => {
  it('retries provider and network failures, not refusals', () => {
    assert.equal(isTemporary({ code: 'ECONNABORTED' }), true);
    assert.equal(isTemporary({ status: 503 }), true);
    assert.equal(isTemporary({ status: 429, code: 20429 }), true);
    assert.equal(isTemporary({ status: 429, code: 60203 }), false);
    assert.equal(isTemporary({ status: 400, code: 60200 }), false);
    assert.equal(isTemporary({ responseCode: 421 }), true);
    assert.equal(isTemporary({ responseCode: 550 }), false);
  });

  it('logs the provider code without the phone number', () => {
    const line = describeDeliveryError({
      message: 'Invalid parameter `To`: +919876543210',
      status: 400,
      code: 60200,
    });
    assert.equal(line, 'Invalid parameter `To`: ****** (code 60200, status 400)');
  });
});

describe('Twilio settings', () => {
  const base = {
    DATABASE_URL: 'postgresql://x',
    JWT_ACCESS_SECRET: 'x'.repeat(32),
    OTP_PEPPER: 'x'.repeat(16),
    FIELD_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
  };
  const problem = (extra: Record<string, string>) => {
    try {
      validateEnv({ ...base, ...extra });
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  };

  it('accepts none, an API key, or an auth token', () => {
    assert.equal(problem({ TWILIO_ACCOUNT_SID: '', TWILIO_AUTH_TOKEN: '' }), null);
    assert.equal(problem(TWILIO), null);
    const token = { TWILIO_ACCOUNT_SID: TWILIO.TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN: 't' };
    assert.equal(problem({ ...token, TWILIO_FROM_NUMBER: '+14155550100' }), null);
    assert.equal(problem({ ...token, TWILIO_FROM_NUMBER: 'AGAHNI' }), null);
  });

  it('refuses to start with an incomplete or mistyped set', () => {
    const without = (key: keyof typeof TWILIO) => problem({ ...TWILIO, [key]: '' });
    assert.match(without('TWILIO_ACCOUNT_SID') ?? '', /TWILIO_ACCOUNT_SID/);
    assert.match(without('TWILIO_API_KEY_SECRET') ?? '', /TWILIO_API_KEY_SECRET/);
    assert.match(without('TWILIO_API_KEY_SID') ?? '', /TWILIO_API_KEY_SID/);
    assert.match(without('TWILIO_VERIFY_SERVICE_SID') ?? '', /TWILIO_VERIFY_SERVICE_SID/);
    assert.match(problem({ ...TWILIO, TWILIO_VERIFY_SERVICE_SID: 'MG12' }) ?? '', /"VA"/);
    assert.match(problem({ TWILIO_FROM_NUMBER: '9876543210' }) ?? '', /TWILIO_FROM_NUMBER/);
    assert.match(problem({ ...TWILIO, OTP_MAX_ATTEMPTS: '6' }) ?? '', /OTP_MAX_ATTEMPTS/);
  });
});

describe('access tokens', () => {
  const secret = 'x'.repeat(40);
  const user = { id: 'u1', role: 'ADMIN', name: 'A', email: 'a@x.test', sessionId: 's1' };
  const jwt = new JwtService({ secret, verifyOptions: { algorithms: ['HS256'] } });
  const guard = new JwtAuthGuard(new Reflector(), jwt, {
    get: async (sid: string, sub: string) => (sid === 's1' && sub === 'u1' ? user : null),
  } as unknown as ActiveSessionCache);
  const request = (token?: unknown) => {
    const req = { cookies: { agh_at: token }, headers: {}, user: undefined };
    const handler = () => undefined;
    return {
      req,
      ctx: {
        getHandler: () => handler,
        getClass: () => Object,
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext,
    };
  };

  it('accepts a token of an open session', async () => {
    const { req, ctx } = request(jwt.sign({ sub: 'u1', sid: 's1' }, { expiresIn: 60 }));
    assert.equal(await guard.canActivate(ctx), true);
    assert.deepEqual(req.user, user);
  });

  it('refuses ended sessions and malformed, unsigned, foreign or never-expiring tokens', async () => {
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(
      JSON.stringify({ sub: 'u1', sid: 's1', exp: 4e9 }),
    ).toString('base64url')}.`;
    for (const token of [
      undefined,
      { an: 'object' },
      none,
      jwt.sign({ sub: 'u1', sid: 'ended' }, { expiresIn: 60 }),
      jwt.sign({ sub: 'u1' }, { expiresIn: 60 }),
      jwt.sign({ sub: 'u1', sid: 's1' }),
      jwt.sign({ sub: 'u1', sid: 's1' }, { expiresIn: -1 }),
      jwt.sign({ sub: 'u1', sid: 's1' }, { expiresIn: 60, secret: 'y'.repeat(40) }),
    ])
      await assert.rejects(guard.canActivate(request(token).ctx), UnauthorizedException);
  });
});

it('never stores or replays sign-in answers for an Idempotency-Key', async () => {
  const interceptor = new IdempotencyInterceptor({} as PrismaService); // Any database call would throw.
  const ctx = {
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'POST',
        path: '/api/v1/auth/otp/verify',
        headers: { 'idempotency-key': 'k' },
        body: {},
      }),
      getResponse: () => ({}),
    }),
  } as unknown as ExecutionContext;
  const next: CallHandler = { handle: () => of('fresh') };
  const seen: unknown[] = [];
  interceptor.intercept(ctx, next).subscribe((v) => seen.push(v));
  assert.deepEqual(seen, ['fresh']);
});
