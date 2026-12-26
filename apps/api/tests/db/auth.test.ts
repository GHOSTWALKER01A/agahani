/**
 * Sign-in, refresh and sign-out against a real PostgreSQL, because they depend on its locks. Needs a
 * migrated database whose name contains "test" (see jobs.test.ts).
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HttpException, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import type { Response } from 'express';
import type { Env } from '../../src/core/config/env';
import { PrismaService } from '../../src/core/database/prisma.service';
import { ActiveSessionCache } from '../../src/core/security/active-session.cache';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../src/core/security/auth-cookies';
import { CryptoService } from '../../src/core/security/crypto.service';
import type { MailService } from '../../src/integrations/messaging/mail.service';
import type { SmsService, VerificationResult } from '../../src/integrations/messaging/sms.service';
import type { ActivityService } from '../../src/modules/activity/activity.service';
import { AuthService } from '../../src/modules/auth/auth.service';
import { OtpService } from '../../src/modules/auth/otp.service';
import { TokenService } from '../../src/modules/auth/token.service';
import { UsersService } from '../../src/modules/users/users.service';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/unset');
if (!url.pathname.includes('test')) {
  throw new Error('Refusing to run: DATABASE_URL must name a database that contains "test"');
}
url.searchParams.set('connection_limit', '8');
process.env.DATABASE_URL = url.toString();
Logger.overrideLogger(false);

const env: Partial<Env> = {
  NODE_ENV: 'production',
  OTP_PEPPER: 'test-pepper-123456',
  FIELD_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  OTP_TTL_SECONDS: 600,
  OTP_MAX_ATTEMPTS: 5,
  OTP_RESEND_COOLDOWN_SECONDS: 60,
  OTP_MAX_PER_HOUR: 5,
  REFRESH_TTL_DAYS: 7,
  SESSION_MAX_DAYS: 30,
  JWT_ACCESS_TTL_SECONDS: 900,
  COOKIE_SECURE: true,
};
const config = { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>;

const STAFF = { channel: 'EMAIL', identifier: 'staff@auth-test.example' } as const;
const STRANGER = { channel: 'EMAIL', identifier: 'stranger@auth-test.example' } as const;
const STAFF_SMS = { channel: 'SMS', identifier: '9000000091' } as const;
const STRANGER_SMS = { channel: 'SMS', identifier: '9000000092' } as const;
const client = { ip: '203.0.113.7', userAgent: 'test' };

const prisma = new PrismaService();
const crypto = new CryptoService(config);
const jwt = new JwtService({ secret: 'x'.repeat(40), signOptions: { expiresIn: 900 } });

const mails: string[] = [];
let mailFailures = 0;
const mail = {
  isConfigured: true,
  send: async (_to: string, message: { text: string }) => {
    if (mailFailures-- > 0) throw new Error('connection reset');
    mails.push(/\d{6}/.exec(message.text)![0]);
  },
} as unknown as MailService;

/** Behaves as Twilio documents Verify: one code and five checks per number until it expires. */
const twilio = {
  started: 0,
  down: false,
  checks: 0,
  code: '246810',
};
const sms = {
  usesVerify: true,
  canMessage: false,
  startVerification: async () => void twilio.started++,
  checkVerification: async (_phone: string, code: string): Promise<VerificationResult> => {
    if (twilio.down) throw Object.assign(new Error('down'), { status: 503 });
    if (++twilio.checks > 5) return 'exhausted';
    return code === twilio.code ? 'approved' : 'wrong';
  },
} as unknown as SmsService;

const sessions = new ActiveSessionCache(prisma);
const tokens = new TokenService(prisma, jwt, crypto, config, sessions);
const otp = new OtpService(prisma, crypto, mail, sms, config);
const auth = new AuthService(prisma, otp, tokens);

/** One browser: keeps cookies like a real one, and can lose an answer. */
class Browser {
  jar: Record<string, string> = {};
  options: Record<string, { expires?: Date; httpOnly?: boolean; secure?: boolean }> = {};
  readonly res = {
    cookie: (name: string, value: string, options: object) => {
      this.jar[name] = value;
      this.options[name] = options;
    },
    clearCookie: (name: string) => delete this.jar[name],
  } as unknown as Response;
  get refreshToken() {
    return this.jar[REFRESH_COOKIE];
  }
  refresh(token = this.refreshToken) {
    return auth.refresh(token, this.res, client);
  }
  async signedIn() {
    const token = this.jar[ACCESS_COOKIE];
    if (!token) return false;
    const { sid, sub } = await jwt.verifyAsync<{ sid: string; sub: string }>(token);
    return (await sessions.get(sid, sub)) !== null;
  }
}

const message = (p: Promise<unknown>) =>
  p.then(
    () => 'OK',
    (err: Error) => err.message,
  );
const clean = async () => {
  await prisma.otpCode.deleteMany({
    where: {
      target: {
        in: [STAFF, STRANGER, STAFF_SMS, STRANGER_SMS].map((x) => x.identifier),
      },
    },
  });
  await prisma.user.deleteMany({ where: { email: { endsWith: '@auth-test.example' } } });
};
/** Moves every code of these tests into the past, instead of waiting. */
const passTime = (seconds: number) => prisma.$executeRaw`
  UPDATE otp_codes SET "createdAt" = "createdAt" - make_interval(secs => ${seconds}::double precision),
                       "expiresAt" = "expiresAt" - make_interval(secs => ${seconds}::double precision)
  WHERE target LIKE '%@auth-test.example' OR target LIKE '900000009_'`;
const delivered = () => otp.onModuleDestroy();
const lastCode = async () => {
  await delivered();
  return mails.at(-1)!;
};
const wrongCode = async () => ((await lastCode()) === '000000' ? '111111' : '000000');

let staff: User;
const signIn = async (user = staff) => {
  const browser = new Browser();
  await tokens.issue(user, browser.res, client);
  return browser;
};

before(async () => {
  await prisma.$connect();
  // Open the whole pool, so that parallel calls really run in parallel.
  await Promise.all(Array.from({ length: 8 }, () => prisma.$executeRaw`SELECT pg_sleep(0.1)`));
});
beforeEach(async () => {
  await clean();
  mails.length = 0;
  mailFailures = 0;
  Object.assign(twilio, { started: 0, down: false, checks: 0 });
  staff = await prisma.user.create({
    data: {
      email: STAFF.identifier,
      phone: STAFF_SMS.identifier,
      name: 'Staff Member',
      role: 'FIELD_OFFICER',
    },
  });
});
after(async () => {
  await clean();
  await prisma.$disconnect();
});

describe('sign-in codes', () => {
  it('signs in once with the right code', async () => {
    const browser = new Browser();
    const asked = await auth.requestOtp(STAFF);
    assert.equal(asked.retryAfter, 60);
    const code = await lastCode();
    const verify = () => auth.verifyOtp({ ...STAFF, code }, browser.res, client, undefined);
    const results = await Promise.all(Array.from({ length: 6 }, () => message(verify())));
    assert.equal(results.filter((r) => r === 'OK').length, 1);
    assert.equal(await browser.signedIn(), true);
    const refresh = browser.options[REFRESH_COOKIE];
    assert.equal(refresh?.httpOnly && refresh.secure, true);
    // The access token carries no personal details.
    const claims = jwt.decode(browser.jar[ACCESS_COOKIE]!) as Record<string, unknown>;
    assert.deepEqual(Object.keys(claims).sort(), ['exp', 'iat', 'sid', 'sub']);
  });

  for (const [real, unknown] of [
    [STAFF, STRANGER],
    [STAFF_SMS, STRANGER_SMS],
  ] as const) {
    it(`answers the same for staff and strangers by ${real.channel}`, async () => {
      const transcript = async (who: typeof real | typeof unknown) => {
        const guess = async () => {
          const code = who.channel === 'EMAIL' ? await wrongCode() : '000000';
          return message(auth.verifyOtp({ ...who, code }, new Browser().res, client, undefined));
        };
        const lines = [await guess()];
        lines.push(await message(auth.requestOtp(who)));
        for (let i = 0; i < 3; i++) lines.push(await guess());
        lines.push(await message(auth.requestOtp(who)));
        await passTime(61);
        lines.push(await message(auth.requestOtp(who)));
        for (let i = 0; i < 6; i++) lines.push(await guess());
        await passTime(61);
        lines.push(await message(auth.requestOtp(who)));
        return lines.map((l) => l.replace(/\d+(s| minutes)/, 'N$1'));
      };
      const [forStaff, forStranger] = [await transcript(real), await transcript(unknown)];
      assert.deepEqual(forStaff, forStranger);
      assert.ok(forStaff.some((l) => l.includes('4 attempts left')));
      assert.ok(forStaff.some((l) => l.startsWith('Too many wrong attempts')));
    });
  }

  it('never accepts a replaced code, even after the newer one was used', async () => {
    await auth.requestOtp(STAFF);
    const old = await lastCode();
    await passTime(61);
    await auth.requestOtp(STAFF);
    const current = await lastCode();
    const verify = (code: string) =>
      message(auth.verifyOtp({ ...STAFF, code }, new Browser().res, client, undefined));
    if (old !== current) assert.match(await verify(old), /not right/);
    assert.equal(await verify(current), 'OK');
    assert.match(await verify(old), /expired or was already used/);
  });

  it('sends one code for parallel requests, and at most five an hour', async () => {
    const burst = await Promise.all(
      Array.from({ length: 6 }, () => message(auth.requestOtp(STAFF))),
    );
    assert.equal(burst.filter((r) => r === 'OK').length, 1);
    for (let i = 0; i < 4; i++) {
      await passTime(61);
      await auth.requestOtp(STAFF);
    }
    await passTime(61);
    const refused = await auth.requestOtp(STAFF).catch((err: HttpException) => err.getResponse());
    const { message: text, retryAfter } = refused as { message: string; retryAfter: number };
    assert.match(text, /^Too many codes requested\. Try again in \d+ minutes\.$/);
    assert.ok(retryAfter > 3_000 && retryAfter < 3_600);
    await delivered();
    assert.equal(mails.length, 5);
  });

  it('allows five parallel guesses, not more', async () => {
    await auth.requestOtp(STAFF);
    const code = await wrongCode();
    const guesses = await Promise.all(
      Array.from({ length: 12 }, () =>
        message(auth.verifyOtp({ ...STAFF, code }, new Browser().res, client, undefined)),
      ),
    );
    assert.equal(guesses.filter((g) => /attempts? left/.test(g)).length, 4);
    assert.match(
      await message(
        auth.verifyOtp({ ...STAFF, code: await lastCode() }, new Browser().res, client, undefined),
      ),
      /Too many wrong attempts/,
    );
  });

  it('retries a delivery that failed on the way, once', async () => {
    mailFailures = 1;
    await auth.requestOtp(STAFF);
    await delivered();
    assert.equal(mails.length, 1);
  });

  it('keeps the attempt when Twilio is down, so the same code works afterwards', async () => {
    await auth.requestOtp(STAFF_SMS);
    const browser = new Browser();
    const verify = () =>
      auth.verifyOtp({ ...STAFF_SMS, code: twilio.code }, browser.res, client, undefined);
    twilio.down = true;
    for (let i = 0; i < 6; i++) await assert.rejects(verify(), ServiceUnavailableException);
    twilio.down = false;
    await verify();
    assert.equal(await browser.signedIn(), true);
    assert.equal(twilio.started, 1);
  });

  it('offers only channels that can deliver, and refuses the others for everyone', async () => {
    const emailOnly = new OtpService(
      prisma,
      crypto,
      mail,
      { usesVerify: false, canMessage: false } as unknown as SmsService,
      config,
    );
    assert.deepEqual(emailOnly.channels, ['EMAIL']);
    for (const name of ['Staff', null])
      await assert.rejects(
        emailOnly.send('SMS', STAFF_SMS.identifier, name),
        ServiceUnavailableException,
      );
  });
});

describe('sessions', () => {
  it('gives parallel and repeated refreshes the same new token', async () => {
    const browser = await signIn();
    const token = browser.refreshToken;
    const tabs = Array.from({ length: 6 }, () => new Browser());
    await Promise.all(tabs.map((tab) => tab.refresh(token)));
    // The first answer was lost: asking again still helps.
    const retry = new Browser();
    await retry.refresh(token);
    assert.equal(new Set([retry, ...tabs].map((t) => t.refreshToken)).size, 1);
    assert.notEqual(retry.refreshToken, token);
    assert.equal(await retry.signedIn(), true);
    const open = { userId: staff.id, revokedAt: null };
    assert.equal(await prisma.session.count({ where: open }), 1);
    await retry.refresh();
  });

  it('ends only the affected session when an old token is replayed', async () => {
    const [laptop, phone] = [await signIn(), await signIn()];
    const stolen = laptop.refreshToken;
    await laptop.refresh();
    await prisma.$executeRaw`
      UPDATE sessions SET "revokedAt" = "revokedAt" - interval '2 minutes' WHERE "userId" = ${staff.id}`;
    assert.match(await message(new Browser().refresh(stolen)), /already used/);
    assert.equal(await laptop.signedIn(), false);
    assert.equal(await message(laptop.refresh()), 'Sign in to continue');
    assert.equal(await phone.signedIn(), true);
    await phone.refresh();
  });

  it('signs out at once, on this device only', async () => {
    const [laptop, phone] = [await signIn(), await signIn()];
    const copy = new Browser();
    copy.jar = { ...laptop.jar };
    assert.equal(await copy.signedIn(), true);
    await auth.logout(laptop.refreshToken, laptop.res);
    assert.deepEqual(laptop.jar, {});
    assert.equal(await copy.signedIn(), false);
    assert.equal(await message(copy.refresh()), 'Sign in to continue');
    assert.equal(await phone.signedIn(), true);
    await phone.refresh();
  });

  it('leaves no session behind when a sign-out and a refresh overlap', async () => {
    for (let i = 0; i < 15; i++) {
      const [browser, tab] = [await signIn(), new Browser()];
      const token = browser.refreshToken;
      await Promise.all([auth.logout(token, browser.res), message(tab.refresh(token))]);
      const open = { userId: staff.id, revokedAt: null };
      assert.equal(await prisma.session.count({ where: open }), 0);
    }
  });

  it('ends 30 days after sign-in however much it is used', async () => {
    const browser = await signIn();
    await prisma.session.updateMany({
      where: { userId: staff.id },
      data: { signedInAt: new Date(Date.now() - 29 * 86_400_000) },
    });
    await browser.refresh();
    const left = browser.options[REFRESH_COOKIE]!.expires!.getTime() - Date.now();
    assert.ok(left > 0 && left <= 86_400_000);
  });

  it('replaces the session this browser already had when signing in again', async () => {
    const browser = await signIn();
    await auth.requestOtp(STAFF);
    const code = await lastCode();
    await auth.verifyOtp({ ...STAFF, code }, browser.res, client, browser.refreshToken);
    assert.equal(await prisma.session.count({ where: { userId: staff.id, revokedAt: null } }), 1);
    assert.equal(await browser.signedIn(), true);
  });

  it('lists devices and signs out the others', async () => {
    const [laptop, phone] = [await signIn(), await signIn()];
    await laptop.refresh();
    const { sid } = jwt.decode(laptop.jar[ACCESS_COOKIE]!) as { sid: string };
    const devices = await tokens.list(staff.id, sid);
    assert.equal(devices.length, 2);
    assert.equal(devices.find((d) => d.current)?.id, sid);
    assert.equal(await tokens.revokeSessions(staff.id, { except: sid }), 1);
    assert.equal(await laptop.signedIn(), true);
    assert.equal(await phone.signedIn(), false);
    // Someone else's session id does nothing.
    const other = await prisma.user.create({
      data: { email: 'other@auth-test.example', name: 'Other' },
    });
    assert.equal(await tokens.revokeSessions(other.id, { only: sid }), 0);
    assert.equal(await laptop.signedIn(), true);
  });

  it('ends sessions when an admin deactivates someone or changes how they sign in', async () => {
    const activity = { log: async () => undefined } as unknown as ActivityService;
    const users = new UsersService(prisma, activity, sessions, tokens);
    const admin = {
      id: 'admin',
      role: 'SUPER_ADMIN' as const,
      name: 'Admin',
      email: 'admin@x.test',
      sessionId: 'admin-session',
    };
    const change = async (dto: Parameters<UsersService['update']>[1]) => {
      const browser = await signIn();
      assert.equal(await browser.signedIn(), true);
      await users.update(staff.id, dto, admin);
      return browser.signedIn();
    };
    assert.equal(await change({ role: 'VIEWER' }), true);
    assert.equal(await change({ phone: '9000000093' }), false);
    assert.equal(await change({ isActive: false }), false);
  });
});
