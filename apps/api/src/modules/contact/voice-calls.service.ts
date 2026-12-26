import {
  BadRequestException,
  GoneException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import type {
  PublicVoiceCall,
  VoiceCallInvite,
  VoiceCallStarted,
  VoiceCallStatus,
  VoiceCredentials,
} from '@agahani/shared';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { CryptoService } from '../../core/security/crypto.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { AgoraService } from '../../integrations/agora/agora.service';
import { callInviteText } from '../../integrations/messaging/templates';
import { CHANNEL_LABEL, ContactService, firstNameOf } from './contact.service';
import type { InviteToCallDto, StartVoiceCallDto } from './contact.dto';

const LINK_MINUTES = 15;
const MAX_CALL_SECONDS = 3600;
const STAFF_UID = 1;
const CALLEE_UID = 2;

const channelOf = (callId: string) => `agahani-${callId}`;
const latestEnd = (call: { createdAt: Date }) => call.createdAt.getTime() + MAX_CALL_SECONDS * 1000;

/**
 * Voice calls over the internet: staff talk from the dashboard, the other person from a link that works
 * for that one call. Order matters: `start` lets the staff member's browser connect, and only then does
 * `invite` send the link, so that nobody gets a link to a call that could not be set up.
 */
@Injectable()
export class VoiceCallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly contact: ContactService,
    private readonly agora: AgoraService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async start(dto: StartVoiceCallDto, actor: AuthUser): Promise<VoiceCallStarted> {
    const { call, messages } = (await this.contact.load(dto)).options;
    const invite = messages[dto.inviteBy];
    if (call.mode === 'BLOCKED') throw new BadRequestException(call.reason);
    if (invite.mode === 'BLOCKED') throw new BadRequestException(invite.reason);

    const now = new Date();
    const mine = {
      ...(dto.party === 'FARMER' ? { farmerId: dto.id } : { leadId: dto.id }),
      startedById: actor.id,
    };
    // An older link would lead into a call that nobody is on any more.
    await this.prisma.voiceCall.updateMany({
      where: { ...mine, endedAt: null },
      data: { endedAt: now },
    });
    const linkToken = randomBytes(16).toString('hex');
    const { id } = await this.prisma.voiceCall.create({
      data: {
        ...mine,
        inviteBy: dto.inviteBy,
        tokenHash: this.crypto.sha256(linkToken),
        createdAt: now,
        expiresAt: now, // the link opens with the first invitation
      },
      select: { id: true },
    });
    return {
      callId: id,
      credentials: this.agora.credentials(channelOf(id), STAFF_UID, MAX_CALL_SECONDS),
      linkToken,
      joinUrl: this.joinUrl(linkToken),
    };
  }

  /** Sends the link, or prepares it for the staff member's own app. May be repeated on either channel. */
  async invite(id: string, dto: InviteToCallDto, actor: AuthUser): Promise<VoiceCallInvite> {
    const call = await this.prisma.voiceCall.findFirst({
      where: { id, startedById: actor.id, tokenHash: this.crypto.sha256(dto.linkToken) },
    });
    if (!call) throw new NotFoundException('Call not found');
    if (call.endedAt || latestEnd(call) <= Date.now())
      throw new GoneException('This call has ended. Start a new one.');

    // Read again: the person may have replied STOP since the call started.
    const person = await this.contact.load(
      call.farmerId
        ? { party: 'FARMER', id: call.farmerId }
        : { party: 'CUSTOMER', id: call.leadId! },
    );
    const route = person.options.messages[dto.channel];
    if (route.mode === 'BLOCKED') throw new BadRequestException(route.reason);

    // Each invitation promises the full time.
    const expiresAt = new Date(Math.min(Date.now() + LINK_MINUTES * 60_000, latestEnd(call)));
    await this.prisma.voiceCall.update({
      where: { id },
      data: { inviteBy: dto.channel, expiresAt },
    });
    const text = callInviteText({
      firstName: person.firstName,
      callerName: firstNameOf(actor.name),
      url: this.joinUrl(dto.linkToken),
      minutes: Math.ceil((expiresAt.getTime() - Date.now()) / 60_000),
    });

    // A failed send does not end the call: staff can still pass the link on themselves.
    let error: string | null = null;
    if (route.mode === 'SERVER')
      await this.contact.deliver(person, dto.channel, text).catch((err: unknown) => {
        if (!(err instanceof HttpException)) throw err;
        error = err.message;
      });
    await this.contact.log(
      person,
      actor,
      'CALL_STARTED',
      `Called ${person.code} (link by ${CHANNEL_LABEL[dto.channel]})`,
      { callId: id },
    );
    return {
      text,
      sent: route.mode === 'SERVER' && !error,
      error,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** Tells the staff member's browser whether the other person hung up or only dropped off. */
  async status(id: string, actor: AuthUser): Promise<VoiceCallStatus> {
    const call = await this.prisma.voiceCall.findFirst({
      where: { id, startedById: actor.id },
      select: { endedAt: true },
    });
    if (!call) throw new NotFoundException('Call not found');
    return { ended: call.endedAt !== null };
  }

  /** Closes the link. Only the person who started the call can end it here; ending twice does nothing. */
  async end(id: string, actor: AuthUser): Promise<{ ok: true }> {
    const { ended } = await this.status(id, actor);
    if (!ended) await this.close({ id });
    return { ok: true };
  }

  async inspectLink(linkToken: string): Promise<PublicVoiceCall> {
    const call = await this.openCall(linkToken);
    return {
      callerName: call.startedBy ? firstNameOf(call.startedBy.name) : 'Agahani',
      calleeName: call.farmer?.firstName ?? firstNameOf(call.lead?.name ?? ''),
      answered: call.answeredAt !== null,
    };
  }

  /** May be repeated during the call, so that reloading the page rejoins it. */
  async answer(linkToken: string): Promise<VoiceCredentials> {
    const call = await this.openCall(linkToken);
    if (!call.answeredAt)
      await this.prisma.voiceCall.update({
        where: { id: call.id },
        data: { answeredAt: new Date() },
      });
    const secondsLeft = Math.ceil((latestEnd(call) - Date.now()) / 1000);
    return this.agora.credentials(channelOf(call.id), CALLEE_UID, secondsLeft);
  }

  /** The farmer or customer hung up. An unknown link gets the same answer, so it tells nothing. */
  async hangUp(linkToken: string): Promise<{ ok: true }> {
    await this.close({ tokenHash: this.hashOf(linkToken) });
    return { ok: true };
  }

  private close(where: { id: string } | { tokenHash: string }) {
    return this.prisma.voiceCall.updateMany({
      where: { ...where, endedAt: null },
      data: { endedAt: new Date() },
    });
  }

  private hashOf(linkToken: string) {
    return this.crypto.sha256(linkToken.trim());
  }

  private joinUrl(linkToken: string) {
    return `${this.config.get('WEB_URL', { infer: true }).replace(/\/+$/, '')}/call/${linkToken}`;
  }

  private async openCall(linkToken: string) {
    const call = await this.prisma.voiceCall.findUnique({
      where: { tokenHash: this.hashOf(linkToken) },
      include: {
        startedBy: { select: { name: true } },
        farmer: { select: { firstName: true } },
        lead: { select: { name: true } },
      },
    });
    if (!call) throw new NotFoundException('This call link is not valid');
    if (call.endedAt) throw new GoneException('This call has ended');
    const openUntil = call.answeredAt ? latestEnd(call) : call.expiresAt.getTime();
    if (openUntil <= Date.now()) throw new GoneException('This call link has expired');
    return call;
  }
}
