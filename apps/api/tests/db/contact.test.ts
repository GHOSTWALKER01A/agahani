/**
 * Calls and messages from the Farmers and Leads rows: who may be contacted, and what a call link allows.
 * Needs a migrated database whose name contains "test" (see jobs.test.ts). Nothing is really sent.
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BadGatewayException,
  BadRequestException,
  GoneException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { ContactRef, MessageChannel } from '@agahani/shared';
import { validateEnv, type Env } from '../../src/core/config/env';
import { PrismaService } from '../../src/core/database/prisma.service';
import { CryptoService } from '../../src/core/security/crypto.service';
import type { AuthUser } from '../../src/core/security/decorators/current-user.decorator';
import { AgoraService } from '../../src/integrations/agora/agora.service';
import type { SmsService } from '../../src/integrations/messaging/sms.service';
import type { WhatsappService } from '../../src/integrations/messaging/whatsapp.service';
import { ActivityService } from '../../src/modules/activity/activity.service';
import { ContactService } from '../../src/modules/contact/contact.service';
import { VoiceCallsService } from '../../src/modules/contact/voice-calls.service';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/unset');
if (!url.pathname.includes('test')) {
  throw new Error('Refusing to run: DATABASE_URL must name a database that contains "test"');
}
Logger.overrideLogger(false);

const env: Partial<Env> = {
  FIELD_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  OTP_PEPPER: 'pepper-pepper-pepper',
  WEB_URL: 'https://agahani.test/',
};
const config = { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>;
const prisma = new PrismaService();
const sent: { via: string; phone: string; body: string }[] = [];
let smsReady = true;
let whatsappReady = false;
let smsFails = false;
const sms = {
  get canMessage() {
    return smsReady;
  },
  send: async (phone: string, body: string) => {
    if (smsFails) throw Object.assign(new Error('to +919876543210 refused'), { status: 400 });
    sent.push({ via: 'SMS', phone, body });
    return { messageId: 'SM1', simulated: false };
  },
} as unknown as SmsService;
const whatsapp = {
  get isConfigured() {
    return whatsappReady;
  },
  sendText: async (phone: string, body: string) => {
    sent.push({ via: 'WHATSAPP', phone, body });
    return { messageId: 'WA1', simulated: false };
  },
} as unknown as WhatsappService;
const agora = new AgoraService(config);
const contact = new ContactService(
  prisma,
  new ActivityService(prisma),
  sms,
  whatsapp,
  agora,
  config,
);
const calls = new VoiceCallsService(prisma, new CryptoService(config), contact, agora, config);

const actor = (id: string): AuthUser => ({
  id,
  role: 'FIELD_OFFICER',
  name: 'Asha Kumari',
  email: `${id}@contact.test`,
  sessionId: 's',
});
const asha = actor('contact-asha');
const ravi = actor('contact-ravi');
const farmer = { party: 'FARMER', id: 'contact-farmer' } as const;
const lead = { party: 'CUSTOMER', id: 'contact-lead' } as const;

const clean = async () => {
  await prisma.voiceCall.deleteMany();
  await prisma.inboundMessage.deleteMany({
    where: { fromPhone: { in: ['9876543210', '9123456780'] } },
  });
  await prisma.activityLog.deleteMany({ where: { entityId: { in: [farmer.id, lead.id] } } });
  await prisma.farmer.deleteMany({ where: { id: farmer.id } });
  await prisma.lead.deleteMany({ where: { id: lead.id } });
  await prisma.user.deleteMany({ where: { id: { in: [asha.id, ravi.id] } } });
};
/** What the dashboard does: starts a call, then sends the link once its own side is connected. */
const callAndInvite = async (ref: ContactRef, channel: MessageChannel = 'SMS', by = asha) => {
  const call = await calls.start({ ...ref, inviteBy: channel }, by);
  const invite = await calls.invite(call.callId, { channel, linkToken: call.linkToken }, by);
  return { ...call, invite };
};
const stopReply = (fromPhone: string, receivedAt = new Date()) =>
  prisma.inboundMessage.create({
    data: { fromPhone, channel: 'SMS', text: 'STOP', intent: 'STOP_OPT_OUT', receivedAt },
  });

describe('calls and messages to one person', () => {
  before(() => prisma.$connect());
  beforeEach(async () => {
    await clean();
    sent.length = 0;
    smsReady = true;
    whatsappReady = false;
    smsFails = false;
    env.AGORA_APP_ID = 'a'.repeat(32);
    env.AGORA_APP_CERTIFICATE = 'b'.repeat(32);
    for (const { id, name, email } of [asha, ravi])
      await prisma.user.create({ data: { id, name, email } });
    await prisma.farmer.create({
      data: {
        id: farmer.id,
        code: 'CONTACT-FR-1',
        firstName: 'Sunita',
        lastName: 'Devi',
        gender: 'FEMALE',
        phone: '9876543210',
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
    await prisma.lead.create({
      data: {
        id: lead.id,
        code: 'CONTACT-LD-1',
        name: 'Meera Singh',
        mobile: '9123456780',
        pincode: '831005',
        locality: 'Kadma',
        products: [],
        contactConsent: true,
        contactConsentAt: new Date(),
      },
    });
  });
  after(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it('sends an SMS and logs it without the text', async () => {
    await contact.sendMessage({ ...farmer, channel: 'SMS', body: 'Pickup at 9' }, asha);
    assert.deepEqual(sent, [{ via: 'SMS', phone: '9876543210', body: 'Pickup at 9' }]);
    const [entry] = await prisma.activityLog.findMany({ where: { entityId: farmer.id } });
    assert.equal(entry?.action, 'MESSAGE_SENT');
    assert.equal(entry?.actorId, asha.id);
    assert.doesNotMatch(JSON.stringify(entry), /Pickup|9876543210/);
  });

  it('refuses a farmer without consent, and hides the number', async () => {
    await prisma.farmer.update({ where: { id: farmer.id }, data: { consentGiven: false } });
    const options = await contact.options(farmer);
    assert.equal(options.phone, null);
    assert.equal(options.call.mode, 'BLOCKED');
    await assert.rejects(
      contact.sendMessage({ ...farmer, channel: 'SMS', body: 'Hi' }, asha),
      BadRequestException,
    );
    await assert.rejects(calls.start({ ...farmer, inviteBy: 'SMS' }, asha), BadRequestException);
    assert.equal(sent.length, 0);
  });

  it('respects STOP: no messages and no call link, but staff can still dial', async () => {
    await prisma.communicationPreference.create({
      data: { farmerId: farmer.id, optOutAt: new Date(), smsOptIn: false, whatsappOptIn: false },
    });
    const options = await contact.options(farmer);
    assert.equal(options.messages.SMS.mode, 'BLOCKED');
    assert.equal(options.messages.WHATSAPP.mode, 'BLOCKED');
    assert.equal(options.call.mode, 'BLOCKED');
    assert.equal(options.phone, '9876543210');
  });

  it('uses the business WhatsApp only within 24 hours of the person’s last message', async () => {
    whatsappReady = true;
    const mode = async () => (await contact.options(farmer)).messages.WHATSAPP.mode;
    const inbound = (hoursAgo: number) =>
      prisma.inboundMessage.create({
        data: {
          fromPhone: '9876543210',
          channel: 'WHATSAPP',
          receivedAt: new Date(Date.now() - hoursAgo * 3_600_000),
        },
      });
    assert.equal(await mode(), 'DEVICE');
    await inbound(25);
    assert.equal(await mode(), 'DEVICE');
    await inbound(1);
    assert.equal(await mode(), 'SERVER');
  });

  it('follows what a customer agreed to, and never uses the email-only placeholder', async () => {
    const before = await contact.options(lead);
    assert.equal(before.messages.WHATSAPP.mode, 'BLOCKED');
    assert.equal(before.messages.SMS.mode, 'SERVER');
    assert.equal(before.preferredChannel, 'SMS');

    await prisma.lead.update({ where: { id: lead.id }, data: { mobile: '9000000000' } });
    const placeholder = await contact.options(lead);
    assert.equal(placeholder.phone, null);
    assert.equal(placeholder.messages.SMS.mode, 'BLOCKED');
    assert.equal(placeholder.call.mode, 'BLOCKED');
  });

  it('respects STOP from a customer, until they agree again', async () => {
    const modes = async () => {
      const { messages, call } = await contact.options(lead);
      return [messages.WHATSAPP.mode, messages.SMS.mode, call.mode];
    };
    await prisma.lead.update({ where: { id: lead.id }, data: { whatsappConsent: true } });
    assert.deepEqual(await modes(), ['DEVICE', 'SERVER', 'SERVER']);
    const call = await calls.start({ ...lead, inviteBy: 'SMS' }, asha);
    await stopReply('9123456780');
    assert.deepEqual(await modes(), ['BLOCKED', 'BLOCKED', 'BLOCKED']);
    await assert.rejects(
      contact.sendMessage({ ...lead, channel: 'SMS', body: 'Hi' }, asha),
      BadRequestException,
    );
    await assert.rejects(
      calls.invite(call.callId, { channel: 'SMS', linkToken: call.linkToken }, asha),
      BadRequestException,
      'STOP between starting the call and sending the link',
    );
    assert.equal(sent.length, 0);
    await prisma.lead.update({
      where: { id: lead.id },
      data: { contactConsentAt: new Date(Date.now() + 1000) },
    });
    assert.deepEqual(await modes(), ['DEVICE', 'SERVER', 'SERVER']);
  });

  it('respects STOP for every farmer on that phone, not only the one the inbox marked', async () => {
    await stopReply('9876543210', new Date(Date.now() - 86_400_000));
    assert.equal((await contact.options(farmer)).messages.SMS.mode, 'SERVER', 'before consent');
    await stopReply('9876543210', new Date(Date.now() + 1000));
    assert.equal((await contact.options(farmer)).messages.SMS.mode, 'BLOCKED');
    await prisma.inboundMessage.create({
      data: {
        fromPhone: '9876543210',
        channel: 'SMS',
        intent: 'START_OPT_IN',
        receivedAt: new Date(Date.now() + 2000),
      },
    });
    assert.equal((await contact.options(farmer)).messages.SMS.mode, 'SERVER', 'after START');
  });

  it('sends nothing until the caller is connected', async () => {
    const call = await calls.start({ ...lead, inviteBy: 'SMS' }, asha);
    assert.equal(sent.length, 0);
    assert.equal(await prisma.activityLog.count({ where: { entityId: lead.id } }), 0);
    assert.deepEqual((await contact.options(lead)).recent, [], 'nobody was called yet');
    await assert.rejects(calls.inspectLink(call.linkToken), GoneException);
    const wrong = { channel: 'SMS', linkToken: 'f'.repeat(32) } as const;
    await assert.rejects(calls.invite(call.callId, wrong, asha), NotFoundException);
    const right = { channel: 'SMS', linkToken: call.linkToken } as const;
    await assert.rejects(calls.invite(call.callId, right, ravi), NotFoundException);
    assert.equal(sent.length, 0);
    await calls.end(call.callId, asha);
    await assert.rejects(calls.invite(call.callId, right, asha), GoneException);
  });

  it('keeps one link through repeated invitations, each with the full time', async () => {
    const call = await callAndInvite(lead);
    await prisma.voiceCall.update({
      where: { id: call.callId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await assert.rejects(calls.inspectLink(call.linkToken), GoneException);
    const again = { channel: 'SMS', linkToken: call.linkToken } as const;
    const { expiresAt } = await calls.invite(call.callId, again, asha);
    assert.ok(new Date(expiresAt).getTime() > Date.now() + 14 * 60_000);
    assert.equal(sent.length, 2);
    assert.equal(sent[0]!.body, sent[1]!.body);
    await calls.inspectLink(call.linkToken);
  });

  it('closes the older link when the same person is called again', async () => {
    const first = await callAndInvite(lead);
    const byRavi = await callAndInvite(lead, 'SMS', ravi);
    const second = await callAndInvite(lead);
    await assert.rejects(calls.inspectLink(first.linkToken), GoneException);
    await calls.inspectLink(second.linkToken);
    await calls.inspectLink(byRavi.linkToken); // a colleague's call goes on
  });

  it('tells a hang-up from a dropped connection', async () => {
    const call = await callAndInvite(lead);
    await calls.answer(call.linkToken);
    assert.deepEqual(await calls.status(call.callId, asha), { ended: false });
    await assert.rejects(calls.status(call.callId, ravi), NotFoundException);
    assert.deepEqual(await calls.hangUp('f'.repeat(32)), { ok: true }); // unknown link: no hint
    assert.deepEqual(await calls.status(call.callId, asha), { ended: false });
    await calls.hangUp(call.linkToken);
    assert.deepEqual(await calls.status(call.callId, asha), { ended: true });
  });

  it('shows what colleagues did lately, newest first, without the text', async () => {
    assert.deepEqual((await contact.options(lead)).recent, []);
    await callAndInvite(lead);
    await contact.sendMessage({ ...lead, channel: 'SMS', body: 'Secret text' }, ravi);
    const answered = await callAndInvite(lead);
    await calls.answer(answered.linkToken);
    const { recent } = await contact.options(lead);
    assert.deepEqual(
      recent.map(({ kind, by, answered }) => [kind, by, answered]),
      [
        ['CALL', 'Asha', true],
        ['MESSAGE', 'Asha', false],
        ['CALL', 'Asha', false],
      ],
    );
    assert.doesNotMatch(JSON.stringify(recent), /Secret|9123456780/);
  });

  it('runs a call: link sent, answered, reloaded, ended', async () => {
    const call = await callAndInvite(lead);
    assert.equal(call.invite.sent, true);
    assert.match(call.joinUrl, /^https:\/\/agahani\.test\/call\/[0-9a-f]{32}$/);
    assert.equal(sent[0]?.phone, '9123456780');
    assert.ok(sent[0]?.body.includes(call.joinUrl));
    const row = await prisma.voiceCall.findUniqueOrThrow({ where: { id: call.callId } });
    assert.ok(!JSON.stringify(row).includes(call.linkToken), 'only the hash is stored');

    const token = call.linkToken;
    const people = { callerName: 'Asha', calleeName: 'Meera' };
    assert.deepEqual(await calls.inspectLink(token), { ...people, answered: false });
    const answered = await calls.answer(token);
    assert.equal(answered.channel, call.credentials.channel);
    assert.notEqual(answered.uid, call.credentials.uid);
    assert.match(answered.token, /^007/); // Agora AccessToken2

    // Answered calls outlive the link's 15 minutes, so a reload gets back in.
    await prisma.voiceCall.update({
      where: { id: call.callId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await calls.answer(token);
    assert.equal((await calls.inspectLink(token)).answered, true);

    await assert.rejects(calls.end(call.callId, ravi), NotFoundException);
    await calls.end(call.callId, asha);
    await calls.end(call.callId, asha);
    await assert.rejects(calls.answer(token), GoneException);
  });

  it('closes an unanswered link after it expires, and any call after an hour', async () => {
    const { callId, linkToken: token } = await callAndInvite(lead);
    await prisma.voiceCall.update({
      where: { id: callId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await assert.rejects(calls.inspectLink(token), GoneException);
    await prisma.voiceCall.update({
      where: { id: callId },
      data: { answeredAt: new Date(), createdAt: new Date(Date.now() - 3_601_000) },
    });
    await assert.rejects(calls.answer(token), GoneException);
    await assert.rejects(calls.inspectLink('f'.repeat(32)), NotFoundException);
  });

  it('keeps the call when the link cannot be sent, so staff can pass it on', async () => {
    smsFails = true;
    const failed = await callAndInvite(lead);
    assert.equal(failed.invite.sent, false);
    assert.match(failed.invite.error ?? '', /could not send/);
    assert.doesNotMatch(failed.invite.error ?? '', /9876543210/);
    await calls.inspectLink(failed.linkToken);
    await assert.rejects(
      contact.sendMessage({ ...lead, channel: 'SMS', body: 'Hi' }, asha),
      BadGatewayException,
    );

    smsReady = false; // no SMS provider: staff send the link from their own phone
    const device = await callAndInvite(lead);
    assert.equal(device.invite.sent, false);
    assert.equal(device.invite.error, null);
    assert.ok(device.invite.text.includes(device.joinUrl));
  });

  it('blocks internet calls until Agora is set up', async () => {
    env.AGORA_APP_ID = undefined;
    assert.equal((await contact.options(farmer)).call.mode, 'BLOCKED');
    assert.equal((await contact.options(farmer)).messages.SMS.mode, 'SERVER');
  });

  it('deletes a customer’s calls with the customer', async () => {
    await calls.start({ ...lead, inviteBy: 'SMS' }, asha);
    await prisma.lead.delete({ where: { id: lead.id } });
    assert.equal(await prisma.voiceCall.count(), 0);
  });
});

it('the API does not start with only half of the Agora keys', () => {
  const base = {
    DATABASE_URL: 'postgresql://x/y',
    JWT_ACCESS_SECRET: 'x'.repeat(32),
    OTP_PEPPER: 'x'.repeat(16),
    FIELD_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
  };
  assert.throws(
    () => validateEnv({ ...base, AGORA_APP_ID: 'a'.repeat(32) }),
    /AGORA_APP_CERTIFICATE/,
  );
  const keys = { AGORA_APP_ID: 'a'.repeat(32), AGORA_APP_CERTIFICATE: 'b'.repeat(32) };
  assert.equal(validateEnv({ ...base, ...keys }).AGORA_APP_ID, keys.AGORA_APP_ID);

  // Call links must open a page that may use the microphone.
  const live = { NODE_ENV: 'production', COOKIE_SECURE: 'true', SMTP_HOST: 'mail.test' };
  const starts = (env: object) => validateEnv({ ...base, ...keys, ...env });
  assert.throws(() => starts(live), /WEB_URL/);
  assert.throws(() => starts({ WEB_URL: 'http://192.168.1.5:3000' }), /WEB_URL/);
  starts({ ...live, WEB_URL: 'https://agahani.test' });
  assert.doesNotThrow(() => validateEnv({ ...base, ...live }), 'not needed without Agora');
});
