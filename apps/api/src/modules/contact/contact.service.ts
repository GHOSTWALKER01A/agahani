import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  fullName,
  type ContactEvent,
  type ContactOptions,
  type ContactRef,
  type ContactRoute,
  type MessageChannel,
} from '@agahani/shared';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { AgoraService } from '../../integrations/agora/agora.service';
import { describeDeliveryError } from '../../integrations/messaging/delivery-error';
import { SmsService } from '../../integrations/messaging/sms.service';
import { WhatsappService } from '../../integrations/messaging/whatsapp.service';
import { ActivityService } from '../activity/activity.service';
import type { SendDirectMessageDto } from './contact.dto';

/** The website stores this for people who left only an email address. It is somebody's real number. */
const EMAIL_ONLY_MOBILE = '9000000000';
/** WhatsApp delivers free text from a business only this long after the person's last message. */
const WHATSAPP_WINDOW_MS = 24 * 3_600_000;

const RECENT_EVENTS = 3;

export const CHANNEL_LABEL: Record<MessageChannel, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS' };
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;
const entityOf = (ref: ContactRef) => (ref.party === 'FARMER' ? 'FARMER' : 'ENQUIRY');

export interface ContactPerson {
  ref: ContactRef;
  code: string;
  firstName: string;
  options: ContactOptions;
}

interface Permissions {
  /** Set when this person may not be contacted at all. */
  all: string | null;
  WHATSAPP: string | null;
  SMS: string | null;
}

const blocked = (reason: string): ContactRoute => ({ mode: 'BLOCKED', reason });

/** Decides how staff may reach one farmer or household lead, and sends one-to-one messages. */
@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly sms: SmsService,
    private readonly whatsapp: WhatsappService,
    private readonly agora: AgoraService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async options(ref: ContactRef): Promise<ContactOptions> {
    return (await this.load(ref)).options;
  }

  async sendMessage(dto: SendDirectMessageDto, actor: AuthUser): Promise<{ ok: true }> {
    const person = await this.load(dto);
    const label = CHANNEL_LABEL[dto.channel];
    const route = person.options.messages[dto.channel];
    if (route.mode !== 'SERVER')
      throw new BadRequestException(route.reason ?? `${label} is not available`);

    const messageId = await this.deliver(person, dto.channel, dto.body);
    // The text stays out of the log: it is personal data, and the log outlives an erased person.
    await this.log(person, actor, 'MESSAGE_SENT', `Sent ${label} to ${person.code}`, {
      channel: dto.channel,
      messageId,
    });
    return { ok: true };
  }

  /** Sends through the provider and returns its message ID. The error is safe to show to staff. */
  async deliver(person: ContactPerson, channel: MessageChannel, body: string): Promise<string> {
    const phone = person.options.phone!;
    try {
      const sent =
        channel === 'WHATSAPP'
          ? await this.whatsapp.sendText(phone, body)
          : await this.sms.send(phone, body);
      return sent.messageId;
    } catch (err) {
      this.logger.warn(
        `${CHANNEL_LABEL[channel]} to ${person.code} failed: ${describeDeliveryError(err)}`,
      );
      throw new BadGatewayException(
        `${CHANNEL_LABEL[channel]} could not send this message. Try again or use another way.`,
      );
    }
  }

  log(
    person: ContactPerson,
    actor: AuthUser,
    action: string,
    summary: string,
    meta?: Record<string, string>,
  ) {
    return this.activity.log({
      actorId: actor.id,
      entity: entityOf(person.ref),
      entityId: person.ref.id,
      action,
      summary,
      meta,
    });
  }

  async load(ref: ContactRef): Promise<ContactPerson> {
    return ref.party === 'FARMER' ? this.loadFarmer(ref.id) : this.loadCustomer(ref.id);
  }

  private async loadFarmer(id: string): Promise<ContactPerson> {
    const f = await this.prisma.farmer.findFirst({
      where: { id, deletedAt: null },
      select: {
        code: true,
        firstName: true,
        lastName: true,
        phone: true,
        whatsappAvailable: true,
        consentGiven: true,
        consentAt: true,
        commPreference: { select: { whatsappOptIn: true, smsOptIn: true, optOutAt: true } },
      },
    });
    if (!f) throw new NotFoundException('Farmer not found');
    const pref = f.commPreference;
    const stopped = Boolean(pref?.optOutAt) || (await this.repliedStop(f.phone, f.consentAt));
    const optedOut = (channel: MessageChannel, optIn?: boolean) =>
      stopped || optIn === false
        ? `${f.firstName} asked not to get ${CHANNEL_LABEL[channel]} messages`
        : null;
    return this.describe(
      { party: 'FARMER', id },
      { code: f.code, firstName: f.firstName, name: fullName(f), phone: f.phone },
      f.whatsappAvailable ? 'WHATSAPP' : 'SMS',
      {
        all: f.consentGiven ? null : 'No consent on record, so this farmer may not be contacted',
        WHATSAPP: optedOut('WHATSAPP', pref?.whatsappOptIn),
        SMS: optedOut('SMS', pref?.smsOptIn),
      },
    );
  }

  private async loadCustomer(id: string): Promise<ContactPerson> {
    const l = await this.prisma.lead.findUnique({
      where: { id },
      select: {
        code: true,
        name: true,
        mobile: true,
        contactConsent: true,
        contactConsentAt: true,
        whatsappConsent: true,
      },
    });
    if (!l) throw new NotFoundException('Lead not found');
    const all = !l.contactConsent
      ? 'This customer did not agree to be contacted'
      : l.mobile === EMAIL_ONLY_MOBILE
        ? 'This customer signed up by email and gave no mobile number'
        : null;
    const firstName = firstNameOf(l.name);
    const stopped = (await this.repliedStop(l.mobile, l.contactConsentAt))
      ? `${firstName} replied STOP to Agahani’s messages`
      : null;
    return this.describe(
      { party: 'CUSTOMER', id },
      { code: l.code, firstName, name: l.name, phone: l.mobile },
      l.whatsappConsent ? 'WHATSAPP' : 'SMS',
      {
        all,
        WHATSAPP:
          stopped ??
          (l.whatsappConsent ? null : 'This customer did not agree to WhatsApp messages'),
        SMS: stopped,
      },
    );
  }

  /**
   * Whether the last such reply from this phone was STOP and not START. Farmers also have a stored
   * preference; customers have only their replies. Signing up again after a STOP counts as a new consent.
   */
  private async repliedStop(phone: string, consentAt: Date | null): Promise<boolean> {
    const last = await this.prisma.inboundMessage.findFirst({
      where: {
        fromPhone: phone,
        intent: { in: ['STOP_OPT_OUT', 'START_OPT_IN'] },
        ...(consentAt && { receivedAt: { gt: consentAt } }),
      },
      orderBy: { receivedAt: 'desc' },
      select: { intent: true },
    });
    return last?.intent === 'STOP_OPT_OUT';
  }

  private async recentEvents(ref: ContactRef): Promise<ContactEvent[]> {
    const latest = { orderBy: { createdAt: 'desc' }, take: RECENT_EVENTS } as const;
    const [calls, messages] = await Promise.all([
      this.prisma.voiceCall.findMany({
        where: {
          ...(ref.party === 'FARMER' ? { farmerId: ref.id } : { leadId: ref.id }),
          // Without an invitation nobody was called: this side never got connected.
          expiresAt: { gt: this.prisma.voiceCall.fields.createdAt },
        },
        select: { createdAt: true, answeredAt: true, startedBy: { select: { name: true } } },
        ...latest,
      }),
      this.prisma.activityLog.findMany({
        where: { entity: entityOf(ref), entityId: ref.id, action: 'MESSAGE_SENT' },
        select: { createdAt: true, actor: { select: { name: true } } },
        ...latest,
      }),
    ]);
    return [
      ...calls.map((c) => ({
        kind: 'CALL' as const,
        at: c.createdAt.toISOString(),
        by: c.startedBy && firstNameOf(c.startedBy.name),
        answered: c.answeredAt !== null,
      })),
      ...messages.map((m) => ({
        kind: 'MESSAGE' as const,
        at: m.createdAt.toISOString(),
        by: m.actor && firstNameOf(m.actor.name),
        answered: false,
      })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, RECENT_EVENTS);
  }

  private async describe(
    ref: ContactRef,
    who: { code: string; firstName: string; name: string; phone: string },
    preferredChannel: MessageChannel,
    deny: Permissions,
  ): Promise<ContactPerson> {
    const messages: Record<MessageChannel, ContactRoute> = {
      WHATSAPP:
        (deny.all ?? deny.WHATSAPP)
          ? blocked((deny.all ?? deny.WHATSAPP)!)
          : await this.whatsappRoute(who.phone),
      SMS: (deny.all ?? deny.SMS) ? blocked((deny.all ?? deny.SMS)!) : this.smsRoute(),
    };
    const unreachable = messages.WHATSAPP.mode === 'BLOCKED' && messages.SMS.mode === 'BLOCKED';
    const call: ContactRoute = deny.all
      ? blocked(deny.all)
      : !this.agora.isConfigured
        ? blocked('Internet calls are not set up yet. An admin has to add the Agora keys.')
        : unreachable
          ? blocked(`${who.firstName} opted out of messages, so the call link cannot be sent`)
          : { mode: 'SERVER', reason: this.localLinkWarning() };
    return {
      ref,
      code: who.code,
      firstName: who.firstName,
      options: {
        ...ref,
        name: who.name,
        phone: deny.all ? null : who.phone,
        preferredChannel:
          messages[preferredChannel].mode !== 'BLOCKED'
            ? preferredChannel
            : preferredChannel === 'SMS'
              ? 'WHATSAPP'
              : 'SMS',
        messages,
        call,
        recent: await this.recentEvents(ref),
      },
    };
  }

  private localLinkWarning(): string | null {
    return /^http:\/\/localhost\b/.test(this.config.get('WEB_URL', { infer: true }))
      ? 'Test setup: call links open only on this computer, because WEB_URL is localhost.'
      : null;
  }

  private smsRoute(): ContactRoute {
    return this.sms.canMessage
      ? { mode: 'SERVER', reason: null }
      : { mode: 'DEVICE', reason: 'SMS is not set up here, so this opens your own messages app.' };
  }

  private async whatsappRoute(phone: string): Promise<ContactRoute> {
    if (!this.whatsapp.isConfigured)
      return { mode: 'DEVICE', reason: 'This opens your own WhatsApp with the message filled in.' };
    const recent = await this.prisma.inboundMessage.findFirst({
      where: {
        fromPhone: phone,
        channel: 'WHATSAPP',
        receivedAt: { gt: new Date(Date.now() - WHATSAPP_WINDOW_MS) },
      },
      select: { id: true },
    });
    return recent
      ? { mode: 'SERVER', reason: null }
      : {
          mode: 'DEVICE',
          reason:
            'WhatsApp lets Agahani’s number write only within 24 hours of a person’s last message, so this opens your own WhatsApp.',
        };
  }
}
