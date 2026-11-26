import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  formatInr,
  normalizeIndianMobile,
  type BroadcastItem,
  type BroadcastPreviewResult,
  type BroadcastPriceRegionGroup,
  type BroadcastRecipientItem,
} from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CodeService } from '../../common/utils/code.service';
import { paginate, skipTake } from '../../common/utils/pagination';
import { ActivityService } from '../activity/activity.service';
import { AiService } from '../ai/ai.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import type { Env } from '../../config/env';
import type {
  BroadcastApprovalDto,
  BroadcastListQueryDto,
  CreateBroadcastDto,
  InboundWebhookDto,
  PreviewBroadcastDto,
} from './broadcasts.dto';

function currentIstHour(): number {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  return ist.getHours();
}

function sanitizeVar(v: string): string {
  // Meta WhatsApp template variables cannot contain newlines or >4 consecutive spaces
  return v.replace(/[\r\n]+/g, ' ').replace(/\s{4,}/g, ' ').trim();
}

@Injectable()
export class BroadcastsService {
  private readonly logger = new Logger(BroadcastsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
    private readonly ai: AiService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private async resolveEligibleAudience(filters: PreviewBroadcastDto['filters'], preferredChannel: PreviewBroadcastDto['channel']) {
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
        ...(filters.crop && { crops: { some: { cropName: { contains: filters.crop, mode: 'insensitive' } } } }),
      },
      include: {
        commPreference: true,
        crops: { take: 2, orderBy: { areaAcres: 'desc' }, include: { resourceType: { select: { id: true, name: true, agmarknetCommodity: true } } } },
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
    const settings = await this.prisma.dashboardSettings.findUnique({ where: { id: 'default' } }).catch(() => null);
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
      const optedOut = pref?.optOutAt != null || (!pref?.whatsappOptIn && !pref?.smsOptIn && pref !== null);
      const messagedRecently = pref?.lastMessagedAt != null && pref.lastMessagedAt > yesterday;
      if (!f.consentGiven || optedOut || messagedRecently) {
        excludedCount++;
        continue;
      }

      const useWa = preferredChannel === 'WHATSAPP' && (pref ? pref.whatsappOptIn : f.whatsappAvailable);
      const channel: 'WHATSAPP' | 'SMS' | 'VOICE' = useWa ? 'WHATSAPP' : 'SMS';
      const mandi1 = f.nearestMandis[0]?.mandi;
      const mandi2 = f.nearestMandis[1]?.mandi;
      const mandiNames = [mandi1?.name?.replace(' Mandi', ''), mandi2?.name?.replace(' Mandi', '')].filter(Boolean).join(', ') || f.district;
      const primaryCrop = f.crops[0]?.cropName ?? 'चना';
      const secondCrop = f.crops[1]?.cropName;

      const matchPrice = (crop: string) =>
        latestPrices.find(
          (lp) =>
            (lp.resourceType.name.toLowerCase().includes(crop.toLowerCase()) ||
              (lp.resourceType.agmarknetCommodity ?? '').toLowerCase().includes(crop.toLowerCase())) &&
            (!mandi1 || lp.market.toLowerCase().includes((mandi1.agmarknetName ?? mandi1.name.replace(' Mandi', '')).toLowerCase()) || lp.stateCode === f.stateCode),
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
      const var3 = sanitizeVar(`${primaryCrop}: ${formatInr(modalInr)}/क्विंटल (${deltaInr >= 0 ? `+₹${deltaInr}` : `-₹${Math.abs(deltaInr)}`})`);
      const var4 = secondCrop ? sanitizeVar(`${secondCrop}: ${formatInr(modalInr + 450)}/क्विंटल`) : '—';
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
    const { eligible, excludedCount } = await this.resolveEligibleAudience(dto.filters, dto.channel);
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
    const hour = currentIstHour();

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
      throw new BadRequestException('No eligible opted-in farmers match these filters (or all were messaged within 24h)');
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
                const aiLine = dto.customAiNotes?.[e.regionKey] ? `\n${sanitizeVar(dto.customAiNotes[e.regionKey]!)}` : '';
                const offerLine = dto.customOfferLine ? `\n${sanitizeVar(dto.customOfferLine)}` : '';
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
        include: { approvedBy: { select: { id: true, name: true } }, secondApprovedBy: { select: { id: true, name: true } } },
      });
      await this.activity.log(
        { actorId: actor.id, entity: 'FARMER', entityId: b.id, action: 'CREATED', summary: `Drafted broadcast ${b.code} for ${b.totalRecipients} farmers` },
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

    const hour = currentIstHour();
    if (!b.scheduledFor && (hour < 9 || hour >= 20)) {
      throw new BadRequestException('TRAI & quiet-hours rule: promotional messages can only be sent between 9:00 AM and 8:00 PM IST. Set a scheduled time inside that window.');
    }

    if (!b.approvedById) {
      if (b.requiresSecondApproval) {
        const updated = await this.prisma.broadcast.update({
          where: { id },
          data: { approvedById: actor.id, status: 'PENDING_SECOND_APPROVAL' },
          include: { approvedBy: { select: { id: true, name: true } }, secondApprovedBy: { select: { id: true, name: true } } },
        });
        await this.activity.log({ actorId: actor.id, entity: 'FARMER', entityId: id, action: 'STATUS_CHANGED', summary: `1st admin approved ${b.code} (>500 recipients — awaiting 2nd admin)` });
        return this.toBroadcastItem(updated);
      }
      return this.dispatchBroadcast(id, actor.id, undefined);
    }

    if (b.requiresSecondApproval && !b.secondApprovedById) {
      if (b.approvedById === actor.id && actor.role !== 'SUPER_ADMIN') {
        throw new BadRequestException('Above 500 recipients, a second distinct admin must confirm');
      }
      return this.dispatchBroadcast(id, b.approvedById, actor.id);
    }

    return this.dispatchBroadcast(id, b.approvedById, b.secondApprovedById ?? undefined);
  }

  private async dispatchBroadcast(id: string, approvedById: string, secondApprovedById?: string): Promise<BroadcastItem> {
    const recipients = await this.prisma.broadcastRecipient.findMany({ where: { broadcastId: id, status: 'QUEUED' }, include: { farmer: { select: { phone: true } } } });
    const now = new Date();
    let sent = 0;
    let totalCost = 0;

    for (const r of recipients) {
      const msgId = `demo-msg-${r.id.slice(-8)}`;
      await this.prisma.broadcastRecipient.update({
        where: { id: r.id },
        data: { status: 'DELIVERED', providerMessageId: msgId, sentAt: now, deliveredAt: now },
      });
      await this.prisma.communicationPreference.upsert({
        where: { farmerId: r.farmerId },
        create: { farmerId: r.farmerId, lastMessagedAt: now },
        update: { lastMessagedAt: now },
      });
      sent++;
      totalCost += Number(r.costInr);
    }

    const updated = await this.prisma.broadcast.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        approvedById,
        secondApprovedById,
        sentCount: sent,
        deliveredCount: sent,
        actualCostInr: Math.round(totalCost * 100) / 100,
        completedAt: now,
      },
      include: { approvedBy: { select: { id: true, name: true } }, secondApprovedBy: { select: { id: true, name: true } } },
    });
    return this.toBroadcastItem(updated);
  }

  async list(q: BroadcastListQueryDto) {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.broadcast.findMany({
        include: { approvedBy: { select: { id: true, name: true } }, secondApprovedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        ...skipTake(q),
      }),
      this.prisma.broadcast.count(),
    ]);
    return paginate(rows.map((r) => this.toBroadcastItem(r)), total, q);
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

  /** Section 2 & Section 4 Inbound Webhook: handles `1` (Sell produce), `STOP`/`बंद` opt-out, or GPS pin! */
  async handleInboundWebhook(dto: InboundWebhookDto, rawBody?: string, signatureHeader?: string) {
    const waSecret = this.config.get('WHATSAPP_APP_SECRET', { infer: true });
    if (dto.channel === 'WHATSAPP' && waSecret && signatureHeader && rawBody) {
      const expected = `sha256=${createHmac('sha256', waSecret).update(rawBody).digest('hex')}`;
      const a = Buffer.from(expected);
      const b = Buffer.from(signatureHeader);
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        throw new UnauthorizedException('Invalid WhatsApp webhook signature');
      }
    }

    const phone = normalizeIndianMobile(dto.fromPhone);
    const farmers = await this.prisma.farmer.findMany({
      where: { deletedAt: null, OR: [{ phone }, { alternatePhone: phone }] },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    });
    const farmer = farmers[0];
    const cleanText = (dto.text ?? '').trim();
    const upper = cleanText.toUpperCase();

    let intent: 'SELL_PRODUCE' | 'STOP_OPT_OUT' | 'LOCATION_PIN' | 'INBOX' = 'INBOX';
    if (dto.latitude !== undefined && dto.longitude !== undefined) {
      intent = 'LOCATION_PIN';
    } else if (upper === '1' || cleanText === '१') {
      intent = 'SELL_PRODUCE';
    } else if (upper === 'STOP' || cleanText === 'बंद' || upper === 'BAND') {
      intent = 'STOP_OPT_OUT';
    }

    if (farmer) {
      if (intent === 'STOP_OPT_OUT') {
        await this.prisma.communicationPreference.upsert({
          where: { farmerId: farmer.id },
          create: { farmerId: farmer.id, whatsappOptIn: false, smsOptIn: false, voiceOptIn: false, optOutAt: new Date() },
          update: { whatsappOptIn: false, smsOptIn: false, voiceOptIn: false, optOutAt: new Date() },
        });
      } else if (intent === 'SELL_PRODUCE') {
        const ticketNo = await this.codes.request();
        await this.prisma.farmerRequest.create({
          data: {
            ticketNo,
            farmerId: farmer.id,
            kind: 'REQUIREMENT',
            category: 'SELL_PRODUCE',
            title: `Replied "1" to sell produce (${farmer.block}, ${farmer.district})`,
            description: `Farmer replied "1" via ${dto.channel} from ${phone}. Assign block field officer to follow up with latest mandi price & lot pickup.`,
            priority: 'HIGH',
            channel: dto.channel === 'WHATSAPP' ? 'WHATSAPP' : 'SMS',
            slaDueAt: new Date(Date.now() + 72 * 3_600_000),
          },
        });
      } else if (intent === 'LOCATION_PIN' && dto.latitude !== undefined && dto.longitude !== undefined) {
        await this.prisma.farmerLocation.create({
          data: {
            farmerId: farmer.id,
            type: 'FARM',
            latitude: dto.latitude,
            longitude: dto.longitude,
            source: 'WHATSAPP_PIN',
            consentAt: new Date(),
          },
        });
        await this.prisma.farmer.update({ where: { id: farmer.id }, data: { latitude: dto.latitude, longitude: dto.longitude } });
      }
    }

    const saved = await this.prisma.inboundMessage.create({
      data: {
        farmerId: farmer?.id,
        fromPhone: phone,
        channel: dto.channel,
        text: dto.text,
        latitude: dto.latitude,
        longitude: dto.longitude,
        providerMessageId: dto.providerMessageId,
        intent,
      },
    });
    return { ok: true, intent, inboundId: saved.id, farmerCode: farmer?.code ?? null };
  }

  async listInboundInbox() {
    return this.prisma.inboundMessage.findMany({
      include: { farmer: { select: { id: true, code: true, firstName: true, lastName: true, district: true } } },
      orderBy: { receivedAt: 'desc' },
      take: 100,
    });
  }

  private toBroadcastItem(b: {
    id: string;
    code: string;
    title: string;
    channel: 'WHATSAPP' | 'SMS' | 'VOICE';
    status: 'DRAFT' | 'PENDING_SECOND_APPROVAL' | 'SCHEDULED' | 'SENDING' | 'COMPLETED' | 'CANCELLED';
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
