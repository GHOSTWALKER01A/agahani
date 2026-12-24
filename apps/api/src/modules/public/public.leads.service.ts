import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { LeadProductsJsonSchema, type CreateLeadResponse } from '@agahani/shared';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { paginate, skipTake } from '../../core/http/pagination';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { CodeService } from '../../core/utils/code.service';
import { ActivityService } from '../activity/activity.service';
import { assertAssignable } from '../users/assignable';
import { LeadSyncService } from './lead-sync.service';
import type { CreateLeadDto, LeadQueryDto, UpdateLeadDto } from './public.dto';

/** Captures, deduplicates, manages, and aggregates household leads from agahani.in. */
@Injectable()
export class PublicLeadsService {
  private readonly logger = new Logger(PublicLeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly codes: CodeService,
    private readonly config: ConfigService<Env, true>,
    private readonly leadSync: LeadSyncService,
  ) {}

  async createLead(dto: CreateLeadDto, ip?: string): Promise<CreateLeadResponse> {
    if (dto.website) {
      this.logger.warn('Lead honeypot triggered; ignoring');
      return {
        ok: true,
        leadCode: 'LD-0000-0000',
        serviceable: false,
        updatedExisting: false,
        messageEn: 'Thanks. We have noted your request.',
        messageHi: 'धन्यवाद। हमने आपका अनुरोध दर्ज कर लिया है।',
      };
    }

    const turnstileSecret = this.config.get('TURNSTILE_SECRET_KEY', { infer: true });
    if (turnstileSecret && dto.source !== 'FOOTER_SUBSCRIBE') {
      if (!dto.turnstileToken) {
        throw new BadRequestException('Verification check failed. Please complete the challenge.');
      }
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: dto.turnstileToken,
          ...(ip && { remoteip: ip }),
        }),
        signal: AbortSignal.timeout(5_000),
      }).catch(() => null);
      const verifyBody = verifyRes
        ? ((await verifyRes.json().catch(() => ({}))) as { success?: boolean })
        : null;
      if (!verifyBody?.success) {
        throw new BadRequestException('Verification check failed. Please try again.');
      }
    }

    const zone = await this.prisma.retry(() =>
      this.prisma.deliveryZone.findUnique({ where: { pincode: dto.pincode } }),
    );
    const serviceable = Boolean(zone && zone.isActive && zone.status === 'LIVE');
    const source = serviceable ? dto.source : 'WAITLIST';
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

    const dedupeWhere: Prisma.LeadWhereInput =
      dto.email && dto.mobile === '9000000000'
        ? { email: dto.email, createdAt: { gte: thirtyDaysAgo } }
        : { mobile: dto.mobile, createdAt: { gte: thirtyDaysAgo } };

    const existing = await this.prisma.lead.findFirst({
      where: dedupeWhere,
      orderBy: { createdAt: 'desc' },
    });

    const lead = existing
      ? await this.prisma.lead.update({
          where: { id: existing.id },
          data: {
            source,
            name: dto.name,
            email: dto.email ?? existing.email,
            pincode: dto.pincode,
            city: dto.city ?? zone?.city ?? existing.city,
            state: dto.state ?? zone?.state ?? existing.state,
            locality: dto.locality,
            gpsLat: dto.gpsLat,
            gpsLng: dto.gpsLng,
            serviceable,
            products: dto.products as unknown as Prisma.InputJsonValue,
            frequency: dto.frequency,
            note: dto.note,
            contactConsent: true,
            contactConsentAt: now,
            whatsappConsent: dto.whatsappConsent,
            whatsappConsentAt: dto.whatsappConsent ? now : existing.whatsappConsentAt,
            utmSource: dto.utmSource ?? existing.utmSource,
            utmMedium: dto.utmMedium ?? existing.utmMedium,
            utmCampaign: dto.utmCampaign ?? existing.utmCampaign,
            funnelEvents: dto.funnelEvents ?? existing.funnelEvents,
            sheetSyncStatus: 'PENDING',
            ip,
          },
        })
      : await this.prisma.lead.create({
          data: {
            code: await this.codes.lead(),
            source,
            status: serviceable ? 'NEW' : 'WAITLISTED',
            name: dto.name,
            mobile: dto.mobile,
            email: dto.email,
            pincode: dto.pincode,
            city: dto.city ?? zone?.city,
            state: dto.state ?? zone?.state,
            locality: dto.locality,
            gpsLat: dto.gpsLat,
            gpsLng: dto.gpsLng,
            serviceable,
            products: dto.products as unknown as Prisma.InputJsonValue,
            frequency: dto.frequency,
            note: dto.note,
            contactConsent: true,
            contactConsentAt: now,
            whatsappConsent: dto.whatsappConsent,
            whatsappConsentAt: dto.whatsappConsent ? now : null,
            utmSource: dto.utmSource,
            utmMedium: dto.utmMedium,
            utmCampaign: dto.utmCampaign,
            funnelEvents: dto.funnelEvents ?? [],
            ip,
          },
        });

    await this.activity.log({
      entity: 'ENQUIRY',
      entityId: lead.id,
      action: existing ? 'UPDATED' : 'CREATED',
      summary: `${existing ? 'Updated' : 'New'} household lead ${lead.code} (${lead.locality}, ${lead.pincode})`,
    });

    this.leadSync.enqueueLeadSync(lead.id);

    const firstName = dto.name.trim().split(/\s+/)[0] || dto.name;
    return {
      ok: true,
      leadCode: lead.code,
      serviceable,
      updatedExisting: Boolean(existing),
      messageEn: serviceable
        ? `Thanks, ${firstName}. We’ll WhatsApp you within one working day.`
        : `Thanks, ${firstName}. We’re not in ${dto.pincode} yet — we’ll WhatsApp you the day we arrive.`,
      messageHi: serviceable
        ? `धन्यवाद, ${firstName}। हम एक कार्य दिवस के भीतर आपको व्हाट्सऐप करेंगे।`
        : `धन्यवाद, ${firstName}। हम अभी ${dto.pincode} में नहीं पहुंचे हैं — शुरू होते ही हम आपको व्हाट्सऐप करेंगे।`,
    };
  }

  async listLeads(q: LeadQueryDto) {
    const where: Prisma.LeadWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.source && { source: q.source }),
      ...(q.serviceable !== undefined && { serviceable: q.serviceable }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q) }),
      this.prisma.lead.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async updateLead(id: string, dto: UpdateLeadDto, actor: AuthUser) {
    if (dto.assignedToId) await assertAssignable(this.prisma, dto.assignedToId);
    const lead = await this.prisma.lead.update({ where: { id }, data: dto });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: id,
      action: 'STATUS_CHANGED',
      summary: `Lead ${lead.code} updated`,
    });
    this.leadSync.enqueueLeadUpdate(lead.id);
    return lead;
  }

  async eraseLead(id: string, actor: AuthUser) {
    const lead = await this.prisma.lead.delete({ where: { id } });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: id,
      action: 'DELETED',
      summary: `Erased lead ${lead.code} on DPDP deletion request`,
    });
    this.leadSync.enqueueLeadErase(lead.code, lead.sheetRowNumber);
    return { ok: true, deletedCode: lead.code };
  }

  async leadAnalytics() {
    const leads = await this.prisma.lead.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5000,
      select: {
        id: true,
        source: true,
        status: true,
        pincode: true,
        city: true,
        locality: true,
        serviceable: true,
        products: true,
        frequency: true,
        utmSource: true,
        funnelEvents: true,
        sheetSyncStatus: true,
        createdAt: true,
      },
    });

    const funnelStages = {
      popup_shown: 0,
      pincode_checked: 0,
      form_started: 0,
      lead_saved: leads.length,
    };

    const bySource = new Map<string, number>();
    const byStatus = new Map<string, number>();
    const byFrequency = new Map<string, number>();
    const byDay = new Map<
      string,
      { day: string; serviceable: number; waitlist: number; total: number }
    >();
    const byPincode = new Map<
      string,
      {
        pincode: string;
        city: string;
        locality: string;
        total: number;
        serviceable: number;
        waitlist: number;
      }
    >();
    const byProduct = new Map<string, { slug: string; households: number; totalQty: number }>();
    const byUtm = new Map<string, number>();

    for (const l of leads) {
      const events = l.funnelEvents;
      if (events.some((e) => e === 'popup_shown' || e.startsWith('popup_shown:')))
        funnelStages.popup_shown += 1;
      if (events.some((e) => e === 'pincode_checked' || e.startsWith('pincode_checked:')))
        funnelStages.pincode_checked += 1;
      if (events.some((e) => e === 'form_started' || e.startsWith('form_started:')))
        funnelStages.form_started += 1;

      bySource.set(l.source, (bySource.get(l.source) ?? 0) + 1);
      byStatus.set(l.status, (byStatus.get(l.status) ?? 0) + 1);
      if (l.frequency) byFrequency.set(l.frequency, (byFrequency.get(l.frequency) ?? 0) + 1);
      byUtm.set(l.utmSource || 'direct', (byUtm.get(l.utmSource || 'direct') ?? 0) + 1);

      const dayKey = l.createdAt.toISOString().slice(0, 10);
      const dayBucket = byDay.get(dayKey) ?? { day: dayKey, serviceable: 0, waitlist: 0, total: 0 };
      dayBucket.total += 1;
      if (l.serviceable) dayBucket.serviceable += 1;
      else dayBucket.waitlist += 1;
      byDay.set(dayKey, dayBucket);

      const pinBucket = byPincode.get(l.pincode) ?? {
        pincode: l.pincode,
        city: l.city ?? '',
        locality: l.locality,
        total: 0,
        serviceable: 0,
        waitlist: 0,
      };
      pinBucket.total += 1;
      if (l.serviceable) pinBucket.serviceable += 1;
      else pinBucket.waitlist += 1;
      byPincode.set(l.pincode, pinBucket);

      for (const item of LeadProductsJsonSchema.parse(l.products)) {
        const prod = byProduct.get(item.slug) ?? { slug: item.slug, households: 0, totalQty: 0 };
        prod.households += 1;
        prod.totalQty += Number(item.monthlyQuantity ?? 0);
        byProduct.set(item.slug, prod);
      }
    }

    const total = leads.length;
    const serviceableCount = leads.filter((l) => l.serviceable).length;
    const convertedCount = leads.filter((l) => l.status === 'ACTIVE_HOUSEHOLD').length;

    return {
      summary: {
        total,
        serviceable: serviceableCount,
        waitlist: total - serviceableCount,
        serviceablePct: total > 0 ? Math.round((serviceableCount / total) * 100) : 0,
        converted: convertedCount,
      },
      funnel: [
        { stage: 'Popup opened', count: Math.max(funnelStages.popup_shown, total) },
        { stage: 'Pincode checked', count: Math.max(funnelStages.pincode_checked, total) },
        { stage: 'Form started', count: Math.max(funnelStages.form_started, total) },
        { stage: 'Lead captured', count: funnelStages.lead_saved },
      ],
      dailyTrend: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30),
      pincodeDemand: [...byPincode.values()].sort((a, b) => b.total - a.total).slice(0, 12),
      productDemand: [...byProduct.values()].sort((a, b) => b.households - a.households),
      bySource: [...bySource.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      byStatus: [...byStatus.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      byFrequency: [...byFrequency.entries()].map(([name, value]) => ({ name, value })),
      byUtm: [...byUtm.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
    };
  }
}
