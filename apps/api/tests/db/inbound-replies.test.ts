/**
 * Replies from farmers and customers, in the form that Twilio and Meta really send them. Needs a
 * migrated database whose name contains "test" (see jobs.test.ts).
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Logger, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import type { Env } from '../../src/core/config/env';
import { PrismaService } from '../../src/core/database/prisma.service';
import { CodeService } from '../../src/core/utils/code.service';
import type { AiService } from '../../src/integrations/anthropic/ai.service';
import type { SmsService } from '../../src/integrations/messaging/sms.service';
import type { WhatsappService } from '../../src/integrations/messaging/whatsapp.service';
import type { ActivityService } from '../../src/modules/activity/activity.service';
import { BroadcastsService } from '../../src/modules/broadcasts/broadcasts.service';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/unset');
if (!url.pathname.includes('test')) {
  throw new Error('Refusing to run: DATABASE_URL must name a database that contains "test"');
}
Logger.overrideLogger(false);

const PHONE = '9812345670';
const TOKEN = 'twilio-auth-token';
const SECRET = 'meta-app-secret';
const URLS = [
  'https://agahani.test/api/v1/webhooks/sms',
  'https://agahani.test/backend/webhooks/sms',
];
const env: Partial<Env> = {};
const prisma = new PrismaService();
const service = new BroadcastsService(
  prisma,
  new CodeService(prisma),
  {} as ActivityService,
  {} as AiService,
  { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>,
  {} as WhatsappService,
  {} as SmsService,
);

let messages = 0;
const sms = (Body: string, extra: Record<string, string> = {}) => {
  const form = {
    From: `+91${PHONE}`,
    To: '+15005550006',
    Body,
    MessageSid: `SM${++messages}`,
    ...extra,
  };
  const signature = twilio.getExpectedTwilioSignature(TOKEN, URLS[1]!, form);
  return service.receiveSms(form, { urls: URLS, signature });
};
const whatsapp = (...received: object[]) => {
  const body = { entry: [{ changes: [{ value: { messages: received } }] }] };
  const rawBody = JSON.stringify(body);
  const signature = `sha256=${createHmac('sha256', SECRET).update(rawBody).digest('hex')}`;
  return service.receiveWhatsapp(body, { rawBody, signature });
};
const optedOut = async () =>
  (await prisma.communicationPreference.findMany({ where: { farmer: { phone: PHONE } } })).map(
    (p) => p.optOutAt !== null && !p.smsOptIn && !p.whatsappOptIn,
  );

const clean = async () => {
  await prisma.farmerRequest.deleteMany({ where: { farmer: { phone: PHONE } } });
  await prisma.inboundMessage.deleteMany({ where: { fromPhone: PHONE } });
  await prisma.farmer.deleteMany({ where: { phone: PHONE } });
};

describe('replies from farmers and customers', () => {
  before(() => prisma.$connect());
  beforeEach(async () => {
    await clean();
    Object.assign(env, {
      NODE_ENV: 'production',
      TWILIO_AUTH_TOKEN: TOKEN,
      WHATSAPP_APP_SECRET: SECRET,
      WHATSAPP_VERIFY_TOKEN: 'our-word',
    });
    for (const n of [1, 2])
      await prisma.farmer.create({
        data: {
          code: `REPLY-FR-${n}`,
          firstName: `Farmer ${n}`,
          gender: 'FEMALE',
          phone: PHONE,
          village: 'Kandi',
          block: 'Kandi',
          district: 'Garhwa',
          stateCode: 'JH',
          totalLandAcres: 2,
          landholdingClass: 'MARGINAL',
          landOwnership: 'OWNED',
          consentGiven: true,
        },
      });
  });
  after(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it('switches messages off with STOP and on with START, for everyone on the phone', async () => {
    for (const word of ['STOP', ' stop. ', 'बंद', 'Band karo!']) {
      assert.deepEqual((await sms(word)).intents, ['STOP_OPT_OUT'], word);
      assert.deepEqual(await optedOut(), [true, true]);
      assert.deepEqual((await sms('Start')).intents, ['START_OPT_IN']);
      assert.deepEqual(await optedOut(), [false, false]);
    }
    assert.deepEqual((await sms('Band gobhi bechna hai')).intents, ['INBOX']);
    assert.deepEqual(await optedOut(), [false, false]);
  });

  it('reads WhatsApp texts, buttons and pins, and ignores delivery receipts', async () => {
    const from = `91${PHONE}`;
    const { intents } = await whatsapp(
      { id: 'w1', from, type: 'text', text: { body: '1' } },
      { id: 'w2', from, type: 'button', button: { text: 'Stop' } },
      { id: 'w3', from, type: 'location', location: { latitude: 24.1, longitude: 83.8 } },
    );
    assert.deepEqual(intents, ['SELL_PRODUCE', 'STOP_OPT_OUT', 'LOCATION_PIN']);
    assert.deepEqual((await whatsapp()).intents, []);
    const rows = await prisma.inboundMessage.findMany({ where: { fromPhone: PHONE } });
    assert.deepEqual(new Set(rows.map((r) => r.channel)), new Set(['WHATSAPP']));
  });

  it('handles a message once, however often it is delivered', async () => {
    await sms('1', { MessageSid: 'SM-same' });
    assert.deepEqual((await sms('1', { MessageSid: 'SM-same' })).intents, []);
    assert.equal(await prisma.farmerRequest.count({ where: { farmer: { phone: PHONE } } }), 1);
  });

  it('does not take a foreign number for an Indian one with the same ending', async () => {
    assert.deepEqual((await sms('STOP', { From: `+1${PHONE}` })).intents, []);
    assert.deepEqual(await optedOut(), []);
  });

  it('refuses replies that nobody signed, also when the secret was never set', async () => {
    const form = { From: `+91${PHONE}`, Body: 'STOP' };
    const forged = { urls: URLS, signature: 'wrong' };
    await assert.rejects(service.receiveSms(form, { urls: URLS }), UnauthorizedException);
    await assert.rejects(service.receiveSms(form, forged), UnauthorizedException);
    await assert.rejects(service.receiveWhatsapp({}, { rawBody: '{}' }), UnauthorizedException);
    env.TWILIO_AUTH_TOKEN = undefined;
    env.WHATSAPP_APP_SECRET = undefined;
    await assert.rejects(service.receiveSms(form, { urls: URLS }), UnauthorizedException);
    await assert.rejects(service.receiveWhatsapp({}, { rawBody: '{}' }), UnauthorizedException);
    assert.deepEqual(await optedOut(), []);

    env.NODE_ENV = 'development'; // for trying it out without an account
    assert.deepEqual((await service.receiveSms(form, { urls: URLS })).intents, ['STOP_OPT_OUT']);
  });

  it('answers Meta only for the right verify token', () => {
    const query = { 'hub.mode': 'subscribe', 'hub.challenge': '42' };
    const ask = (token: string) =>
      service.answerWhatsappChallenge({ ...query, 'hub.verify_token': token });
    assert.equal(ask('our-word'), '42');
    assert.throws(() => ask('guess'), UnauthorizedException);
    env.WHATSAPP_VERIFY_TOKEN = undefined;
    assert.throws(() => ask(''), UnauthorizedException);
  });
});
