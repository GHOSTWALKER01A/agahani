import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import type { Prisma } from '@prisma/client';
import {
  formatInr,
  type BroadcastItem,
  type BroadcastPreviewResult,
  type BroadcastPriceRegionGroup,
  type BroadcastRecipientItem,
} from '@agahani/shared';
import { withJobLock } from '../../core/database/job-lock';
import { PrismaService } from '../../core/database/prisma.service';
import { CodeService } from '../../core/utils/code.service';
import { orderBy, paginate, skipTake } from '../../core/http/pagination';
import { ActivityService } from '../activity/activity.service';
import { AiService } from '../../integrations/anthropic/ai.service';
import {
  answerMetaChallenge,
  intentOf,
  isSignedByMeta,
  readTwilioReplies,
  readWhatsappReplies,
  type InboundReply,
  type ReplyIntent,
} from '../../integrations/messaging/inbound-replies';
import { SmsService } from '../../integrations/messaging/sms.service';
import { WhatsappService } from '../../integrations/messaging/whatsapp.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type { Env } from '../../core/config/env';
import type {
  BroadcastApprovalDto,
  BroadcastListQueryDto,
  CreateBroadcastDto,
  PreviewBroadcastDto,
} from './broadcasts.dto';

function istHourOf(date: Date = new Date()): number {
  const ist = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  return ist.getHours();
}

const BROADCAST_SORTABLE = ['createdAt', 'title', 'totalRecipients', 'status'] as const;

function sanitizeVar(v: string): string {
  // Meta WhatsApp template variables cannot contain newlines or >4 consecutive spaces
  return v
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{4,}/g, ' ')
    .trim();
}

@Injectable()
export class BroadcastsService implements OnModuleDestroy {
  private readonly logger = new Logger(BroadcastsService.name);
  /** Broadcasts this process is sending now. A shutdown waits for the message in progress. */
  private readonly sending = new Set<Promise<unknown>>();
  private stopping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
    private readonly ai: AiService,
    private readonly config: ConfigService<Env, true>,
    private readonly whatsapp: WhatsappService,
    private readonly sms: SmsService,
  ) {}

  /** On a release: finish the message in progress, leave the rest queued for the next process. */
  async onModuleDestroy() {
    this.stopping = true;
    await Promise.allSettled(this.sending);
  }

  private async resolveEligibleAudience(
    filters: PreviewBroadcastDto['filters'],
    preferredChannel: PreviewBroadcastDto['channel'],
  ) {
    const yesterday = new Date(Date.now() - 24 * 3_600_000);
    const allMatching = await this.prisma.farmer.findMany({
      where: {
        deletedAt: null,
        status: filters.status ?? { in: ['ONBOARDED', 'ACTIVE'] },
        ...(filters.stateCode && { stateCode: filters.stateCode }),
        ...(filters.district && { district: { equals: filters.district, mode: 'insensitive' } }),
        ...(filters.block && { block: { equals: filters.block, mode: 'insensitive' } }),
        ...(filters.fpoId && { fpoId: filters.fpoId }),
        ...(filters.segment && { loyaltySegment: filters.segment }),
        ...(filters.language && { preferredLanguage: filters.language }),
        ...(filters.crop && {
          crops: { some: { cropName: { contains: filters.crop, mode: 'insensitive' } } },
        }),
      },
      include: {
        commPreference: true,
        crops: {
          take: 2,
          orderBy: { areaAcres: 'desc' },
          include: { resourceType: { select: { id: true, name: true, agmarknetCommodity: true } } },
        },
        nearestMandis: { orderBy: { rank: 'asc' }, take: 2, include: { mandi: true } },
        fpo: { select: { name: true, collectionPoints: { where: { isActive: true }, take: 1 } } },
      },
      take: 2500,
    });

    const latestPrices = await this.prisma.marketPrice.findMany({
      orderBy: [{ priceDate: 'desc' }, { createdAt: 'desc' }],
      include: { resourceType: { select: { id: true, name: true, agmarknetCommodity: true } } },
      take: 120,
    });
    const settings = await this.prisma.dashboardSettings
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);
    const waCost = Number(settings?.whatsappCostPerMsgInr ?? 0.78);
    const smsCost = Number(settings?.smsCostPerMsgInr ?? 0.22);

    const eligible: {
      farmerId: string;
      farmerCode: string;
      farmerName: string;
      phone: string;
      channel: 'WHATSAPP' | 'SMS' | 'VOICE';
      language: string;
      regionKey: string;
      mandiName: string;
      cropName: string;
      modalInr: number | null;
      deltaInr: number | null;
      collectionPointName: string | null;
      renderedText: string;
      costInr: number;
    }[] = [];

    let excludedCount = 0;
    for (const f of allMatching) {
      const pref = f.commPreference;
      const optedOut =
        pref?.optOutAt != null || (!pref?.whatsappOptIn && !pref?.smsOptIn && pref !== null);
      const messagedRecently = pref?.lastMessagedAt != null && pref.lastMessagedAt > yesterday;
      if (!f.consentGiven || optedOut || messagedRecently) {
        excludedCount++;
        continue;
      }

      const useWa =
        preferredChannel === 'WHATSAPP' && (pref ? pref.whatsappOptIn : f.whatsappAvailable);
      const channel: 'WHATSAPP' | 'SMS' | 'VOICE' = useWa ? 'WHATSAPP' : 'SMS';
      const mandi1 = f.nearestMandis[0]?.mandi;
      const mandi2 = f.nearestMandis[1]?.mandi;
      const mandiNames =
        [mandi1?.name?.replace(' Mandi', ''), mandi2?.name?.replace(' Mandi', '')]
          .filter(Boolean)
          .join(', ') || f.district;
      const primaryCrop = f.crops[0]?.cropName ?? 'चना';
      const secondCrop = f.crops[1]?.cropName;

      const matchPrice = (crop: string) =>
        latestPrices.find(
          (lp) =>
            (lp.resourceType.name.toLowerCase().includes(crop.toLowerCase()) ||
              (lp.resourceType.agmarknetCommodity ?? '')
                .toLowerCase()
                .includes(crop.toLowerCase())) &&
            (!mandi1 ||
              lp.market
                .toLowerCase()
                .includes(
                  (mandi1.agmarknetName ?? mandi1.name.replace(' Mandi', '')).toLowerCase(),
                ) ||
              lp.stateCode === f.stateCode),
        );

      const p1 = matchPrice(primaryCrop);
      const modalInr = p1 ? Math.round(Number(p1.modalPriceInr)) : 5400;
      const prevRow = p1
        ? latestPrices.find((lp) => lp.resourceTypeId === p1.resourceTypeId && lp.id !== p1.id)
        : undefined;
      const deltaInr = prevRow ? Math.round(modalInr - Number(prevRow.modalPriceInr)) : 120;

      const cpName = f.fpo?.collectionPoints[0]?.name ?? `${f.block} केंद्र`;
      const regionKey = `${mandi1?.name ?? f.district} · ${primaryCrop}`;

      const var1 = sanitizeVar(f.firstName);
      const var2 = sanitizeVar(mandiNames);
      const var3 = sanitizeVar(
        `${primaryCrop}: ${formatInr(modalInr)}/क्विंटल (${deltaInr >= 0 ? `+₹${deltaInr}` : `-₹${Math.abs(deltaInr)}`})`,
      );
      const var4 = secondCrop
        ? sanitizeVar(`${secondCrop}: ${formatInr(modalInr + 450)}/क्विंटल`)
        : '—';
      const var5 = sanitizeVar(`${formatInr(modalInr + 250)}/क्विंटल`);
      const var6 = sanitizeVar(cpName);

      const renderedText = [
        `नमस्ते ${var1} जी, आज के मंडी भाव (${var2}):`,
        var3,
        ...(var4 !== '—' ? [var4] : []),
        `Agahani खरीद भाव: ${var5}, ${var6} संग्रह केंद्र पर।`,
        `बेचना हो तो 1 भेजें। संदेश बंद करने के लिए STOP भेजें।`,
      ].join('\n');

      eligible.push({
        farmerId: f.id,
        farmerCode: f.code,
        farmerName: [f.firstName, f.lastName].filter(Boolean).join(' '),
        phone: f.phone,
        channel,
        language: f.preferredLanguage,
        regionKey,
        mandiName: mandi1?.name ?? `${f.district} Mandi`,
        cropName: primaryCrop,
        modalInr,
        deltaInr,
        collectionPointName: cpName,
        renderedText,
        costInr: channel === 'WHATSAPP' ? waCost : smsCost,
      });
    }

    return { eligible, excludedCount };
  }

  async preview(dto: PreviewBroadcastDto): Promise<BroadcastPreviewResult> {
    const { eligible, excludedCount } = await this.resolveEligibleAudience(
      dto.filters,
      dto.channel,
    );
    const regionMap = new Map<string, BroadcastPriceRegionGroup>();

    for (const item of eligible) {
      let grp = regionMap.get(item.regionKey);
      if (!grp) {
        let aiContextDraft = '';
        if (dto.includeAiContext) {
          const res = await this.ai.draftPriceContextLine({
            mandiName: item.mandiName,
            cropName: item.cropName,
            modalPriceInr: item.modalInr,
            weeklyDeltaInr: item.deltaInr,
            language: 'HINDI',
          });
          aiContextDraft = res.data;
        }
        grp = {
          regionKey: item.regionKey,
          mandiName: item.mandiName,
          cropName: item.cropName,
          modalPriceInr: item.modalInr,
          weeklyDeltaInr: item.deltaInr,
          agahaniOfferInr: item.modalInr !== null ? item.modalInr + 250 : null,
          collectionPointName: item.collectionPointName,
          recipientCount: 0,
          whatsappCount: 0,
          smsCount: 0,
          sampleHindiText: item.renderedText,
          aiContextDraft,
        };
        regionMap.set(item.regionKey, grp);
      }
      grp.recipientCount++;
      if (item.channel === 'WHATSAPP') grp.whatsappCount++;
      else grp.smsCount++;
    }

    const whatsappCount = eligible.filter((e) => e.channel === 'WHATSAPP').length;
    const smsOnlyCount = eligible.length - whatsappCount;
    const estimatedCostInr = Math.round(eligible.reduce((s, e) => s + e.costInr, 0) * 100) / 100;
    const hour = istHourOf();

    return {
      totalEligible: eligible.length,
      whatsappCount,
      smsOnlyCount,
      excludedCount,
      priceRegionCount: regionMap.size,
      requiresSecondApproval: eligible.length > 500,
      outsideTraiWindow: hour < 9 || hour >= 20,
      estimatedCostInr,
      regions: Array.from(regionMap.values()).sort((a, b) => b.recipientCount - a.recipientCount),
      sampleMessages: eligible.slice(0, 5).map((e) => ({
        farmerCode: e.farmerCode,
        farmerName: e.farmerName,
        channel: e.channel,
        text: e.renderedText,
      })),
    };
  }

  async create(dto: CreateBroadcastDto, actor: AuthUser): Promise<BroadcastItem> {
    const { eligible } = await this.resolveEligibleAudience(dto.filters, dto.channel);
    if (!eligible.length) {
      throw new BadRequestException(
        'No eligible opted-in farmers match these filters (or all were messaged within 24h)',
      );
    }

    const requiresSecondApproval = eligible.length > 500;
    const estCost = Math.round(eligible.reduce((s, e) => s + e.costInr, 0) * 100) / 100;
    const tpl = await this.prisma.messageTemplate.findFirst({ where: { isActive: true } });

    const created = await this.prisma.$transaction(async (tx) => {
      const code = await this.codes.broadcast(tx);
      const b = await tx.broadcast.create({
        data: {
          code,
          title: dto.title,
          filters: dto.filters as unknown as Prisma.InputJsonValue,
          channel: dto.channel,
          templateId: tpl?.id,
          status: 'DRAFT',
          totalRecipients: eligible.length,
          estimatedCostInr: estCost,
          requiresSecondApproval,
          createdById: actor.id,
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
          recipients: {
            createMany: {
              data: eligible.map((e) => {
                const aiLine = dto.customAiNotes?.[e.regionKey]
                  ? `\n${sanitizeVar(dto.customAiNotes[e.regionKey]!)}`
                  : '';
                const offerLine = dto.customOfferLine
                  ? `\n${sanitizeVar(dto.customOfferLine)}`
                  : '';
                return {
                  farmerId: e.farmerId,
                  regionKey: e.regionKey,
                  channel: e.channel,
                  renderedText: `${e.renderedText}${aiLine}${offerLine}`,
                  costInr: e.costInr,
                  status: 'QUEUED',
                };
              }),
            },
          },
        },
        include: {
          approvedBy: { select: { id: true, name: true } },
          secondApprovedBy: { select: { id: true, name: true } },
        },
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FARMER',
          entityId: b.id,
          action: 'CREATED',
          summary: `Drafted broadcast ${b.code} for ${b.totalRecipients} farmers`,
        },
        tx,
      );
      return b;
    });

    return this.toBroadcastItem(created);
  }

  /** Section 2 approval gate + TRAI 9am-8pm window + dual-admin approval for >500 recipients. */
  async approve(id: string, dto: BroadcastApprovalDto, actor: AuthUser): Promise<BroadcastItem> {
    const b = await this.prisma.broadcast.findUnique({ where: { id } });
    if (!b) throw new NotFoundException('Broadcast not found');
    if (b.status === 'COMPLETED' || b.status === 'CANCELLED') {
      throw new BadRequestException(`Broadcast ${b.code} is already ${b.status.toLowerCase()}`);
    }
    // Approval sends (or schedules) messages to farmers; an explicit "don't send" must not send.
    if (dto.confirmSend === false) {
      throw new BadRequestException(
        'Approving sends this broadcast to farmers. Pass confirmSend: true to go ahead.',
      );
    }

    const isFutureScheduled = Boolean(b.scheduledFor && b.scheduledFor.getTime() > Date.now());
    const targetHour =
      isFutureScheduled && b.scheduledFor ? istHourOf(b.scheduledFor) : istHourOf();
    if (targetHour < 9 || targetHour >= 20) {
      throw new BadRequestException(
        'TRAI & quiet-hours rule: promotional messages can only be sent between 9:00 AM and 8:00 PM IST.',
      );
    }

    const markScheduledOrDispatch = async (firstApproverId: string, secondApproverId?: string) => {
      if (isFutureScheduled) {
        const scheduled = await this.prisma.broadcast.update({
          where: { id },
          data: {
            status: 'SCHEDULED',
            approvedById: firstApproverId,
            ...(secondApproverId && { secondApprovedById: secondApproverId }),
          },
          include: {
            approvedBy: { select: { id: true, name: true } },
            secondApprovedBy: { select: { id: true, name: true } },
          },
        });
        await this.activity.log({
          actorId: actor.id,
          entity: 'FARMER',
          entityId: id,
          action: 'STATUS_CHANGED',
          summary: `Scheduled broadcast ${b.code} for ${b.scheduledFor!.toISOString()}`,
        });
        return this.toBroadcastItem(scheduled);
      }
      const item = await this.dispatchBroadcast(id, firstApproverId, secondApproverId);
      if (!item) throw new ConflictException(`Broadcast ${b.code} is already being sent`);
      return item;
    };

    if (!b.approvedById) {
      if (b.requiresSecondApproval) {
        const updated = await this.prisma.broadcast.update({
          where: { id },
          data: { approvedById: actor.id, status: 'PENDING_SECOND_APPROVAL' },
          include: {
            approvedBy: { select: { id: true, name: true } },
            secondApprovedBy: { select: { id: true, name: true } },
          },
        });
        await this.activity.log({
          actorId: actor.id,
          entity: 'FARMER',
          entityId: id,
          action: 'STATUS_CHANGED',
          summary: `1st admin approved ${b.code} (>500 recipients — awaiting 2nd admin)`,
        });
        return this.toBroadcastItem(updated);
      }
      return markScheduledOrDispatch(actor.id, undefined);
    }

    if (b.requiresSecondApproval && !b.secondApprovedById) {
      if (b.approvedById === actor.id && actor.role !== 'SUPER_ADMIN') {
        throw new BadRequestException('Above 500 recipients, a second distinct admin must confirm');
      }
      return markScheduledOrDispatch(b.approvedById, actor.id);
    }

    return markScheduledOrDispatch(b.approvedById, b.secondApprovedById ?? undefined);
  }

  /**
   * Sends broadcasts that are due, and finishes any that a restart cut off, inside the TRAI IST window.
   * One that started more than a day ago is left alone, because its prices are out of date. An admin
   * can still press "Approve & send" to finish it.
   */
  @Cron('*/5 * * * *', { name: 'broadcast-scheduled-dispatch', timeZone: 'Asia/Kolkata' })
  async runScheduledBroadcasts(): Promise<void> {
    const hour = istHourOf();
    if (hour < 9 || hour >= 20) return;

    await withJobLock(this.prisma, 'broadcasts:scheduled_dispatch', this.logger, async () => {
      const now = new Date();
      const dayAgo = new Date(now.getTime() - 86_400_000);
      const due = await this.prisma.broadcast.findMany({
        where: {
          approvedById: { not: null },
          OR: [
            { status: 'SCHEDULED', scheduledFor: { lte: now } },
            { status: 'SENDING', startedAt: { gte: dayAgo } },
          ],
        },
        select: { id: true, approvedById: true, secondApprovedById: true },
        take: 10,
      });
      for (const b of due) {
        if (!b.approvedById) continue;
        await this.dispatchBroadcast(b.id, b.approvedById, b.secondApprovedById ?? undefined).catch(
          (err) => {
            this.logger.error(`Scheduled broadcast ${b.id} failed: ${(err as Error).message}`);
          },
        );
      }
    });
  }

  /** Returns null when this broadcast is already being sent, here or in another process. */
  private async dispatchBroadcast(
    id: string,
    approvedById: string,
    secondApprovedById?: string,
  ): Promise<BroadcastItem | null> {
    let item: BroadcastItem | null = null;
    const run = withJobLock(this.prisma, `broadcast:${id}`, this.logger, async () => {
      item = await this.sendQueuedRecipients(id, approvedById, secondApprovedById);
    });
    this.sending.add(run);
    try {
      await run;
    } finally {
      this.sending.delete(run);
    }
    return item;
  }

  private async sendQueuedRecipients(
    id: string,
    approvedById: string,
    secondApprovedById?: string,
  ): Promise<BroadcastItem> {
    const people = {
      approvedBy: { select: { id: true, name: true } },
      secondApprovedBy: { select: { id: true, name: true } },
    } satisfies Prisma.BroadcastInclude;

    await this.prisma.broadcast.updateMany({
      where: { id, startedAt: null },
      data: { startedAt: new Date() },
    });
    const started = await this.prisma.broadcast.update({
      where: { id },
      data: { status: 'SENDING', approvedById, ...(secondApprovedById && { secondApprovedById }) },
      include: people,
    });
    const recipients = await this.prisma.broadcastRecipient.findMany({
      where: { broadcastId: id, status: 'QUEUED' },
      include: { farmer: { select: { phone: true } } },
    });

    for (const r of recipients) {
      if (this.stopping) {
        this.logger.log(
          `Broadcast ${started.code} paused by a shutdown; the next process resumes it`,
        );
        return this.toBroadcastItem(started);
      }
      const now = new Date();
      try {
        const res =
          r.channel === 'WHATSAPP'
            ? await this.whatsapp.sendText(r.farmer.phone, r.renderedText)
            : await this.sms.send(r.farmer.phone, r.renderedText);
        const deliveryStatus = res.simulated ? 'DELIVERED' : 'SENT';
        await this.prisma.broadcastRecipient.update({
          where: { id: r.id },
          data: {
            status: deliveryStatus,
            providerMessageId: res.messageId,
            sentAt: now,
            ...(res.simulated && { deliveredAt: now }),
          },
        });
        await this.prisma.communicationPreference.upsert({
          where: { farmerId: r.farmerId },
          create: { farmerId: r.farmerId, lastMessagedAt: now },
          update: { lastMessagedAt: now },
        });
      } catch (err) {
        const reason =
          err instanceof Error ? err.message.slice(0, 240) : 'Provider delivery failed';
        await this.prisma.broadcastRecipient.update({
          where: { id: r.id },
          data: { status: 'FAILED', errorReason: reason },
        });
      }
    }

    // Counted from the rows, not in the loop: an earlier process may have sent some of them.
    const byStatus = await this.prisma.broadcastRecipient.groupBy({
      by: ['status'],
      where: { broadcastId: id },
      _count: { _all: true },
      _sum: { costInr: true },
    });
    const count = (statuses: string[]) =>
      byStatus.filter((s) => statuses.includes(s.status)).reduce((n, s) => n + s._count._all, 0);
    const reached = byStatus.filter((s) => s.status !== 'QUEUED' && s.status !== 'FAILED');

    const updated = await this.prisma.broadcast.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        sentCount: reached.reduce((n, s) => n + s._count._all, 0),
        deliveredCount: count(['DELIVERED', 'READ']),
        failedCount: count(['FAILED']),
        actualCostInr: reached.reduce((sum, s) => sum + Number(s._sum.costInr ?? 0), 0).toFixed(2),
        completedAt: new Date(),
      },
      include: people,
    });
    return this.toBroadcastItem(updated);
  }

  async list(q: BroadcastListQueryDto) {
    const search = q.search?.trim();
    const where: Prisma.BroadcastWhereInput = search
      ? {
          OR: [
            { code: { contains: search, mode: 'insensitive' } },
            { title: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.broadcast.findMany({
        where,
        include: {
          approvedBy: { select: { id: true, name: true } },
          secondApprovedBy: { select: { id: true, name: true } },
        },
        orderBy: orderBy(BROADCAST_SORTABLE, q.sortBy, q.sortOrder),
        ...skipTake(q),
      }),
      this.prisma.broadcast.count({ where }),
    ]);
    return paginate(
      rows.map((r) => this.toBroadcastItem(r)),
      total,
      q,
    );
  }

  async recipients(broadcastId: string): Promise<BroadcastRecipientItem[]> {
    const rows = await this.prisma.broadcastRecipient.findMany({
      where: { broadcastId },
      include: { farmer: { select: { code: true, firstName: true, lastName: true } } },
      orderBy: [{ regionKey: 'asc' }, { createdAt: 'asc' }],
      take: 300,
    });
    return rows.map((r) => ({
      id: r.id,
      farmerId: r.farmerId,
      farmerCode: r.farmer.code,
      farmerName: [r.farmer.firstName, r.farmer.lastName].filter(Boolean).join(' '),
      regionKey: r.regionKey,
      channel: r.channel,
      status: r.status,
      renderedText: r.renderedText,
      errorReason: r.errorReason,
      costInr: Number(r.costInr),
      sentAt: r.sentAt?.toISOString() ?? null,
      repliedText: r.repliedText,
    }));
  }

  /** Replies to the business WhatsApp number. Without a secret nobody can tell who sent them. */
  async receiveWhatsapp(body: unknown, auth: { rawBody: string; signature?: string }) {
    const secret = this.config.get('WHATSAPP_APP_SECRET', { infer: true });
    if (secret ? !isSignedByMeta(secret, auth.rawBody, auth.signature) : this.isProduction)
      throw this.unsigned('WhatsApp', secret ? undefined : 'WHATSAPP_APP_SECRET');
    return this.receiveReplies('WHATSAPP', readWhatsappReplies(body));
  }

  /** Replies by SMS. Twilio signs with the account's auth token, also when the API uses an API key. */
  async receiveSms(body: unknown, auth: { urls: string[]; signature?: string }) {
    const token = this.config.get('TWILIO_AUTH_TOKEN', { infer: true });
    const form = (body ?? {}) as Record<string, string>;
    const signed =
      token &&
      auth.signature &&
      auth.urls.some((url) => twilio.validateRequest(token, auth.signature!, url, form));
    if (!signed && (this.isProduction || (token && auth.signature)))
      throw this.unsigned('SMS', token ? undefined : 'TWILIO_AUTH_TOKEN');
    return this.receiveReplies('SMS', readTwilioReplies(body));
  }

  answerWhatsappChallenge(query: Record<string, unknown>): string {
    const answer = answerMetaChallenge(
      this.config.get('WHATSAPP_VERIFY_TOKEN', { infer: true }),
      query,
    );
    if (answer === undefined) throw new UnauthorizedException('Wrong WhatsApp verify token');
    return answer;
  }

  private get isProduction() {
    return this.config.get('NODE_ENV', { infer: true }) === 'production';
  }

  private unsigned(channel: string, missing?: keyof Env) {
    if (missing) this.logger.warn(`${channel} reply refused: set ${missing} to receive replies`);
    return new UnauthorizedException(`Missing or invalid ${channel} webhook signature`);
  }

  private async receiveReplies(channel: 'WHATSAPP' | 'SMS', replies: InboundReply[]) {
    const intents: ReplyIntent[] = [];
    for (const reply of replies) {
      // Providers deliver again when an answer was slow or lost.
      const { providerMessageId } = reply;
      const known =
        providerMessageId &&
        (await this.prisma.inboundMessage.findFirst({
          where: { channel, providerMessageId, fromPhone: reply.phone },
          select: { id: true },
        }));
      if (!known) intents.push(await this.receiveReply(channel, reply));
    }
    return { ok: true, intents };
  }

  /** `1` sells produce, STOP and START switch messages off and on, and a pin places the farm. */
  private async receiveReply(channel: 'WHATSAPP' | 'SMS', reply: InboundReply) {
    const { phone, latitude, longitude } = reply;
    const intent = intentOf(reply);
    const farmers = await this.prisma.farmer.findMany({
      where: { deletedAt: null, OR: [{ phone }, { alternatePhone: phone }] },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    });
    const farmer = farmers[0];

    if (intent === 'STOP_OPT_OUT') {
      // A family often shares one phone, so this counts for every farmer on it.
      const off = {
        whatsappOptIn: false,
        smsOptIn: false,
        voiceOptIn: false,
        optOutAt: new Date(),
      };
      for (const { id } of farmers)
        await this.prisma.communicationPreference.upsert({
          where: { farmerId: id },
          create: { farmerId: id, ...off },
          update: off,
        });
    } else if (intent === 'START_OPT_IN') {
      await this.prisma.communicationPreference.updateMany({
        where: { farmerId: { in: farmers.map((f) => f.id) }, optOutAt: { not: null } },
        data: { whatsappOptIn: true, smsOptIn: true, optOutAt: null },
      });
    } else if (farmer && intent === 'SELL_PRODUCE') {
      const ticketNo = await this.codes.request();
      await this.prisma.farmerRequest.create({
        data: {
          ticketNo,
          farmerId: farmer.id,
          kind: 'REQUIREMENT',
          category: 'SELL_PRODUCE',
          title: `Replied "1" to sell produce (${farmer.block}, ${farmer.district})`,
          description: `Farmer replied "1" via ${channel} from ${phone}. Assign block field officer to follow up with latest mandi price & lot pickup.`,
          priority: 'HIGH',
          channel,
          slaDueAt: new Date(Date.now() + 72 * 3_600_000),
        },
      });
    } else if (
      farmer &&
      intent === 'LOCATION_PIN' &&
      latitude !== undefined &&
      longitude !== undefined
    ) {
      await this.prisma.farmerLocation.create({
        data: {
          farmerId: farmer.id,
          type: 'FARM',
          latitude,
          longitude,
          source: 'WHATSAPP_PIN',
          consentAt: new Date(),
        },
      });
      await this.prisma.farmer.update({
        where: { id: farmer.id },
        data: { latitude, longitude },
      });
    }

    await this.prisma.inboundMessage.create({
      data: {
        farmerId: farmer?.id,
        fromPhone: phone,
        channel,
        text: reply.text,
        latitude,
        longitude,
        providerMessageId: reply.providerMessageId,
        intent,
      },
    });
    return intent;
  }

  async listInboundInbox() {
    return this.prisma.inboundMessage.findMany({
      include: {
        farmer: {
          select: { id: true, code: true, firstName: true, lastName: true, district: true },
        },
      },
      orderBy: { receivedAt: 'desc' },
      take: 100,
    });
  }

  private toBroadcastItem(b: {
    id: string;
    code: string;
    title: string;
    channel: 'WHATSAPP' | 'SMS' | 'VOICE';
    status:
      'DRAFT' | 'PENDING_SECOND_APPROVAL' | 'SCHEDULED' | 'SENDING' | 'COMPLETED' | 'CANCELLED';
    totalRecipients: number;
    sentCount: number;
    deliveredCount: number;
    readCount: number;
    failedCount: number;
    replyCount: number;
    optOutCount: number;
    estimatedCostInr: Prisma.Decimal;
    actualCostInr: Prisma.Decimal;
    requiresSecondApproval: boolean;
    approvedBy: { id: string; name: string } | null;
    secondApprovedBy: { id: string; name: string } | null;
    scheduledFor: Date | null;
    createdAt: Date;
  }): BroadcastItem {
    return {
      id: b.id,
      code: b.code,
      title: b.title,
      channel: b.channel,
      status: b.status,
      totalRecipients: b.totalRecipients,
      sentCount: b.sentCount,
      deliveredCount: b.deliveredCount,
      readCount: b.readCount,
      failedCount: b.failedCount,
      replyCount: b.replyCount,
      optOutCount: b.optOutCount,
      estimatedCostInr: Number(b.estimatedCostInr),
      actualCostInr: Number(b.actualCostInr),
      requiresSecondApproval: b.requiresSecondApproval,
      approvedBy: b.approvedBy,
      secondApprovedBy: b.secondApprovedBy,
      scheduledFor: b.scheduledFor?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
    };
  }
}
