import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import type {
  CreateLeadResponse,
  PublicFarmerStory,
  PublicLabReport,
  PublicLabResultRow,
  PublicNetwork,
  PublicProductItem,
  PublicReview,
  PublicReviewSummary,
  ServiceabilityResult,
  StateCode,
} from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CodeService } from '../../common/utils/code.service';
import { paginate, skipTake } from '../../common/utils/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { LeadSyncService } from './lead-sync.service';
import type {
  CreateEnquiryDto,
  CreateFarmerStoryDto,
  CreateLabReportDto,
  CreateLeadDto,
  CreateReviewDto,
  DeliveryZoneDto,
  EnquiryQueryDto,
  LeadQueryDto,
  PublicLabReportsQueryDto,
  PublicReviewsQueryDto,
  UpdateEnquiryDto,
  UpdateLeadDto,
} from './public.dto';

const PRODUCT_NAMES: Record<string, { name: string; nameHi: string }> = {
  'everyday-rice': { name: 'Everyday rice', nameHi: 'चावल' },
  'katarni-rice': { name: 'Katarni rice', nameHi: 'कतरनी चावल' },
  'chana-dal': { name: 'Chana dal', nameHi: 'चना दाल' },
  'tur-dal': { name: 'Tur dal', nameHi: 'अरहर दाल' },
  besan: { name: 'Besan', nameHi: 'बेसन' },
  sattu: { name: 'Sattu', nameHi: 'सत्तू' },
  makhana: { name: 'Makhana', nameHi: 'मखाना' },
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function computeNextDeliveryDay(deliveryDays: string[]): string | null {
  if (!deliveryDays.length) return null;
  const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const todayIdx = nowIst.getDay();
  const normalized = deliveryDays.map((d) => d.trim().toLowerCase());
  for (let offset = 1; offset <= 7; offset++) {
    const candidate = WEEKDAYS[(todayIdx + offset) % 7]!;
    if (normalized.some((d) => candidate.toLowerCase().startsWith(d.slice(0, 3)))) {
      return candidate;
    }
  }
  return deliveryDays[0] ?? null;
}

@Injectable()
export class PublicService {
  private readonly logger = new Logger(PublicService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly codes: CodeService,
    private readonly config: ConfigService,
    private readonly leadSync: LeadSyncService,
  ) {}

  stores() {
    return this.prisma.store.findMany({
      where: {
        deletedAt: null,
        status: { in: ['OPERATIONAL', 'UNDER_SETUP'] },
        type: { in: ['FLAGSHIP', 'EXPERIENCE_CENTRE', 'FRANCHISE', 'SHOP_IN_SHOP'] },
      },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        addressLine: true,
        locality: true,
        city: true,
        stateCode: true,
        pincode: true,
        latitude: true,
        longitude: true,
        openedOn: true,
      },
      orderBy: [{ status: 'asc' }, { city: 'asc' }],
    });
  }

  async network(): Promise<PublicNetwork> {
    const [fpos, farmers, batchesTested] = await Promise.all([
      this.prisma.fpo.findMany({
        where: { deletedAt: null, partnershipStatus: { in: ['SAMPLING', 'MOU_SIGNED', 'ACTIVE'] } },
        select: {
          stateCode: true,
          district: true,
          totalMembers: true,
          villagesCovered: true,
          primaryCommodities: true,
        },
      }),
      this.prisma.farmer.count({ where: { deletedAt: null, status: { in: ['ONBOARDED', 'ACTIVE'] } } }),
      this.prisma.labReport.count({ where: { status: { in: ['PUBLISHED', 'HELD_BACK'] } } }),
    ]);

    const byDistrict = new Map<
      string,
      { stateCode: StateCode; district: string; fpos: number; members: number; crops: Set<string> }
    >();
    let villages = 0;

    for (const f of fpos) {
      villages += f.villagesCovered ?? 0;
      const key = `${f.stateCode.trim()}:${f.district}`;
      const existing = byDistrict.get(key) ?? {
        stateCode: f.stateCode.trim() as StateCode,
        district: f.district,
        fpos: 0,
        members: 0,
        crops: new Set<string>(),
      };
      existing.fpos += 1;
      existing.members += f.totalMembers ?? 0;
      for (const c of f.primaryCommodities) existing.crops.add(c);
      byDistrict.set(key, existing);
    }

    return {
      farmers,
      villages,
      batchesTested,
      districts: [...byDistrict.values()]
        .map((d) => ({ ...d, crops: [...d.crops] }))
        .sort((a, b) => b.members - a.members),
    };
  }

  async products(): Promise<PublicProductItem[]> {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        resourceTypes: {
          where: { isActive: true, stage: 'PACKED' },
          orderBy: { packSizeKg: 'desc' },
          take: 1,
          include: {
            stockMovements: {
              where: { millingDate: { not: null }, batchCode: { not: null } },
              orderBy: { millingDate: 'desc' },
              take: 1,
              include: { sourceFpo: { select: { district: true } } },
            },
          },
        },
      },
    });

    const publishedReports = await this.prisma.labReport.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { millingDate: 'desc' },
      select: { productSlug: true, batchCode: true, millingDate: true, sourcingDistrict: true },
    });
    const latestReportBySlug = new Map<string, (typeof publishedReports)[number]>();
    for (const r of publishedReports) {
      if (!latestReportBySlug.has(r.productSlug)) latestReportBySlug.set(r.productSlug, r);
    }

    return products.map((p) => {
      const packed = p.resourceTypes[0];
      const latestMove = packed?.stockMovements[0];
      const latestReport = latestReportBySlug.get(p.slug);
      const packSizeKg = packed?.packSizeKg ? Number(packed.packSizeKg) : 1;
      const sellingPriceInr = packed?.sellingPriceInr ? Number(packed.sellingPriceInr) : 0;
      const packSizeLabel = packSizeKg >= 1 ? `${packSizeKg} kg` : `${Math.round(packSizeKg * 1000)} g`;
      const pricePerKgInr = packSizeKg > 0 && sellingPriceInr > 0 ? Math.round((sellingPriceInr / packSizeKg) * 10) / 10 : 0;

      return {
        slug: p.slug,
        name: p.name,
        nameHi: p.nameHi,
        packSizeLabel,
        packSizeKg,
        sellingPriceInr,
        mrpInr: sellingPriceInr,
        pricePerKgInr,
        marketAvgPerKgInr: null,
        marketCheckedOn: null,
        marketComparedAgainst: null,
        latestBatchCode: latestMove?.batchCode ?? latestReport?.batchCode ?? null,
        latestMillingDate:
          latestMove?.millingDate?.toISOString().slice(0, 10) ??
          latestReport?.millingDate.toISOString().slice(0, 10) ??
          null,
        sourcingDistrict: latestMove?.sourceFpo?.district ?? latestReport?.sourcingDistrict ?? null,
        giIndication: packed?.giIndication ?? 'NONE',
        hasLabReport: Boolean(latestReport),
      };
    });
  }

  async serviceability(pincode: string): Promise<ServiceabilityResult> {
    const zone = await this.prisma.retry(() => this.prisma.deliveryZone.findUnique({ where: { pincode } }));
    if (!zone || !zone.isActive) {
      return {
        pincode,
        serviceable: false,
        status: 'WAITLIST',
        city: pincode.startsWith('831') ? 'Jamshedpur' : '',
        state: pincode.startsWith('83') ? 'Jharkhand' : '',
        locality: null,
        localities: [],
        deliveryDays: [],
        nextDeliveryDay: null,
        orderCutoff: null,
        minimumOrderInr: null,
        deliveryFeeInr: null,
        messageEn: `We’re not in ${pincode} yet. Leave your details and we’ll tell you the day we arrive.`,
        messageHi: `हम अभी ${pincode} में डिलीवरी नहीं कर रहे हैं। अपना विवरण छोड़ें, शुरू होते ही हम आपको बताएंगे।`,
      };
    }

    const nextDay = computeNextDeliveryDay(zone.deliveryDays);
    if (zone.status === 'COMING_SOON') {
      return {
        pincode,
        serviceable: false,
        status: 'COMING_SOON',
        city: zone.city,
        state: zone.state,
        locality: zone.locality,
        localities: zone.localities,
        deliveryDays: zone.deliveryDays,
        nextDeliveryDay: nextDay,
        orderCutoff: zone.orderCutoff,
        minimumOrderInr: zone.minimumOrderInr ? Number(zone.minimumOrderInr) : null,
        deliveryFeeInr: zone.deliveryFeeInr ? Number(zone.deliveryFeeInr) : null,
        messageEn: `${zone.locality} (${pincode}) is opening soon. Leave your details and we’ll WhatsApp you on launch day.`,
        messageHi: `${zone.locality} (${pincode}) में जल्द डिलीवरी शुरू हो रही है। विवरण छोड़ें, शुरू होते ही हम व्हाट्सऐप करेंगे।`,
      };
    }

    const cutoffNote = zone.orderCutoff ? ` Order by ${zone.orderCutoff}.` : '';
    return {
      pincode,
      serviceable: true,
      status: 'LIVE',
      city: zone.city,
      state: zone.state,
      locality: zone.locality,
      localities: zone.localities,
      deliveryDays: zone.deliveryDays,
      nextDeliveryDay: nextDay,
      orderCutoff: zone.orderCutoff,
      minimumOrderInr: zone.minimumOrderInr ? Number(zone.minimumOrderInr) : null,
      deliveryFeeInr: zone.deliveryFeeInr ? Number(zone.deliveryFeeInr) : null,
      messageEn: `Yes, we deliver to ${zone.locality} (${pincode}).${nextDay ? ` Next delivery: ${nextDay}.` : ''}${cutoffNote}`,
      messageHi: `हाँ, हम ${zone.locality} (${pincode}) में डिलीवरी करते हैं।${nextDay ? ` अगली डिलीवरी: ${nextDay}।` : ''}`,
    };
  }

  async deliveryZones() {
    return this.prisma.deliveryZone.findMany({
      where: { isActive: true },
      orderBy: [{ status: 'asc' }, { pincode: 'asc' }],
    });
  }

  async upsertDeliveryZone(dto: DeliveryZoneDto, actor: AuthUser) {
    const zone = await this.prisma.deliveryZone.upsert({
      where: { pincode: dto.pincode },
      create: dto,
      update: dto,
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: zone.id,
      action: 'UPDATED',
      summary: `Updated delivery zone ${zone.locality} (${zone.pincode})`,
    });
    return zone;
  }

  async labReports(q: PublicLabReportsQueryDto): Promise<PublicLabReport[]> {
    const search = q.q?.trim();
    const rows = await this.prisma.labReport.findMany({
      where: {
        status: { in: ['PUBLISHED', 'HELD_BACK'] },
        ...(q.product && { productSlug: q.product }),
        ...(search && { batchCode: { contains: search, mode: 'insensitive' } }),
        ...(q.month && {
          millingDate: {
            gte: new Date(`${q.month}-01T00:00:00Z`),
            lt: new Date(new Date(`${q.month}-01T00:00:00Z`).setUTCMonth(new Date(`${q.month}-01T00:00:00Z`).getUTCMonth() + 1)),
          },
        }),
      },
      orderBy: { millingDate: 'desc' },
      take: 60,
    });
    return rows.map((r) => this.serializeLabReport(r));
  }

  async labReportByBatch(batch: string): Promise<PublicLabReport> {
    const report = await this.prisma.labReport.findFirst({
      where: {
        batchCode: { equals: batch.trim(), mode: 'insensitive' },
        status: { in: ['PUBLISHED', 'HELD_BACK'] },
      },
    });
    if (!report) throw new NotFoundException(`No published lab report found for batch ${batch}`);
    return this.serializeLabReport(report);
  }

  async createLabReport(dto: CreateLabReportDto, actor: AuthUser) {
    const data: Prisma.LabReportCreateInput = {
      batchCode: dto.batchCode,
      productSlug: dto.productSlug,
      packSizeLabel: dto.packSizeLabel,
      millingDate: dto.millingDate ?? new Date(),
      sourcingDistrict: dto.sourcingDistrict,
      sourcingFpo: dto.sourcingFpo,
      labName: dto.labName,
      nablCertNo: dto.nablCertNo,
      nablScopeUrl: dto.nablScopeUrl,
      reportNumber: dto.reportNumber,
      sampleDrawnOn: dto.sampleDrawnOn ?? new Date(),
      reportIssuedOn: dto.reportIssuedOn ?? new Date(),
      results: dto.results as unknown as Prisma.InputJsonValue,
      summaryEn: dto.summaryEn,
      summaryHi: dto.summaryHi,
      pdfUrl: dto.pdfUrl,
      status: dto.status,
      heldBackReason: dto.heldBackReason,
      heldBackAction: dto.heldBackAction,
    };
    const report = await this.prisma.labReport.upsert({
      where: { batchCode: dto.batchCode },
      create: data,
      update: data,
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'RESOURCE',
      entityId: report.id,
      action: 'UPDATED',
      summary: `Saved lab report for batch ${report.batchCode}`,
    });
    return report;
  }

  private serializeLabReport(r: {
    id: string;
    batchCode: string;
    productSlug: string;
    packSizeLabel: string;
    millingDate: Date;
    sourcingDistrict: string;
    sourcingFpo: string | null;
    labName: string;
    nablCertNo: string;
    nablScopeUrl: string | null;
    reportNumber: string;
    sampleDrawnOn: Date;
    reportIssuedOn: Date;
    results: unknown;
    summaryEn: string;
    summaryHi: string;
    pdfUrl: string | null;
    status: string;
    heldBackReason: string | null;
    heldBackAction: string | null;
    harvestSeasonLabel: string | null;
    collectedOn: Date | null;
    checkedOn: Date | null;
    packedOn: Date | null;
    firstSoldOn: Date | null;
  }): PublicLabReport {
    const prod = PRODUCT_NAMES[r.productSlug] ?? { name: r.productSlug, nameHi: r.productSlug };
    const millingIso = r.millingDate.toISOString().slice(0, 10);
    return {
      id: r.id,
      batchCode: r.batchCode,
      productSlug: r.productSlug,
      productName: prod.name,
      productNameHi: prod.nameHi,
      packSizeLabel: r.packSizeLabel,
      millingDate: millingIso,
      sourcingDistrict: r.sourcingDistrict,
      sourcingFpo: r.sourcingFpo,
      labName: r.labName,
      nablCertNo: r.nablCertNo,
      nablScopeUrl: r.nablScopeUrl,
      reportNumber: r.reportNumber,
      sampleDrawnOn: r.sampleDrawnOn.toISOString().slice(0, 10),
      reportIssuedOn: r.reportIssuedOn.toISOString().slice(0, 10),
      results: (Array.isArray(r.results) ? r.results : []) as PublicLabResultRow[],
      summaryEn: r.summaryEn,
      summaryHi: r.summaryHi,
      pdfUrl: r.pdfUrl,
      status: r.status === 'HELD_BACK' ? 'HELD_BACK' : 'PUBLISHED',
      heldBackReason: r.heldBackReason,
      heldBackAction: r.heldBackAction,
      journeyDates: {
        harvest: r.harvestSeasonLabel ?? 'Harvested at partner farm',
        collected: r.collectedOn?.toISOString().slice(0, 10) ?? millingIso,
        checked: r.checkedOn?.toISOString().slice(0, 10) ?? millingIso,
        milled: millingIso,
        packed: r.packedOn?.toISOString().slice(0, 10) ?? millingIso,
        firstSold: r.firstSoldOn?.toISOString().slice(0, 10) ?? null,
      },
    };
  }

  async reviews(q: PublicReviewsQueryDto): Promise<{ summary: PublicReviewSummary; items: PublicReview[] }> {
    const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
      q.sort === 'highest'
        ? [{ rating: 'desc' }, { createdAt: 'desc' }]
        : q.sort === 'lowest'
          ? [{ rating: 'asc' }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }];

    const [allApproved, filtered] = await Promise.all([
      this.prisma.review.findMany({ where: { status: 'APPROVED' }, select: { rating: true } }),
      this.prisma.review.findMany({
        where: { status: 'APPROVED', ...(q.product && { productSlug: q.product }) },
        orderBy,
        take: q.limit,
      }),
    ]);

    const totalCount = allApproved.length;
    const avg = totalCount ? Math.round((allApproved.reduce((s, r) => s + r.rating, 0) / totalCount) * 10) / 10 : 0;
    const distribution = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: allApproved.filter((r) => r.rating === stars).length,
    }));

    const items: PublicReview[] = filtered.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      locality: r.locality,
      productSlug: r.productSlug,
      productName: PRODUCT_NAMES[r.productSlug]?.name ?? r.productSlug,
      rating: r.rating,
      monthLabel: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(r.createdAt),
      createdAt: r.createdAt.toISOString(),
      body: r.body,
      bodyHi: r.bodyHi,
      photoUrl: r.photoUrl,
      videoUrl: r.videoUrl,
      verified: r.verifiedOrder,
      source: r.source,
      replyText: r.replyText,
      replyBy: r.replyBy,
    }));

    return {
      summary: {
        totalCount,
        averageRating: avg,
        distribution,
        showSummaryBar: totalCount >= 20,
      },
      items,
    };
  }

  async createReview(dto: CreateReviewDto, actor: AuthUser) {
    const review = await this.prisma.review.create({
      data: {
        ...dto,
        repliedAt: dto.replyText ? new Date() : undefined,
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: review.id,
      action: 'CREATED',
      summary: `Added review from ${review.customerName}, ${review.locality}`,
    });
    return review;
  }

  async farmerStories(district?: string, crop?: string): Promise<PublicFarmerStory[]> {
    const stories = await this.prisma.farmerStory.findMany({
      where: {
        isPublished: true,
        consentSigned: true,
        withdrawnAt: null,
        ...(district && { district: { contains: district, mode: 'insensitive' } }),
        ...(crop && { cropLabel: { contains: crop, mode: 'insensitive' } }),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return stories.map((s) => ({
      id: s.id,
      slug: s.slug,
      farmerName: s.farmerName,
      farmerNameHi: s.farmerNameHi,
      villageOrBlock: s.villageOrBlock,
      district: s.district,
      stateCode: s.stateCode.trim() as StateCode,
      cropLabel: s.cropLabel,
      cropLabelHi: s.cropLabelHi,
      fpoName: s.fpoName,
      quoteOriginal: s.quoteOriginal,
      quoteEn: s.quoteEn,
      checkedFact: s.checkedFact,
      checkedFactHi: s.checkedFactHi,
      portraitUrl: s.portraitUrl,
      videoUrl: s.videoUrl,
    }));
  }

  async createFarmerStory(dto: CreateFarmerStoryDto, actor: AuthUser) {
    const story = await this.prisma.farmerStory.upsert({
      where: { slug: dto.slug },
      create: {
        slug: dto.slug,
        farmerName: dto.farmerName,
        farmerNameHi: dto.farmerNameHi,
        villageOrBlock: dto.villageOrBlock,
        district: dto.district,
        stateCode: dto.stateCode ?? 'JH',
        cropLabel: dto.cropLabel,
        cropLabelHi: dto.cropLabelHi,
        fpoName: dto.fpoName,
        quoteOriginal: dto.quoteOriginal,
        quoteEn: dto.quoteEn,
        checkedFact: dto.checkedFact,
        checkedFactHi: dto.checkedFactHi,
        portraitUrl: dto.portraitUrl ?? '/images/farmer-sunita.png',
        videoUrl: dto.videoUrl,
        consentSigned: dto.consentSigned,
        isPublished: dto.isPublished,
        sortOrder: dto.sortOrder ?? 0,
      },
      update: {
        ...dto,
        ...(dto.stateCode && { stateCode: dto.stateCode }),
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: story.id,
      action: 'UPDATED',
      summary: `Saved farmer story for ${story.farmerName}`,
    });
    return story;
  }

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

    const turnstileSecret = this.config.get<string>('TURNSTILE_SECRET_KEY');
    if (turnstileSecret && dto.turnstileToken) {
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: turnstileSecret, response: dto.turnstileToken, ...(ip && { remoteip: ip }) }),
        signal: AbortSignal.timeout(5_000),
      }).catch(() => null);
      const verifyBody = verifyRes ? ((await verifyRes.json().catch(() => ({}))) as { success?: boolean }) : null;
      if (!verifyBody?.success) {
        throw new BadRequestException('Verification check failed. Please try again.');
      }
    }

    const zone = await this.prisma.retry(() => this.prisma.deliveryZone.findUnique({ where: { pincode: dto.pincode } }));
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
      orderBy: { createdAt: 'asc' },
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
    const byDay = new Map<string, { day: string; serviceable: number; waitlist: number; total: number }>();
    const byPincode = new Map<
      string,
      { pincode: string; city: string; locality: string; total: number; serviceable: number; waitlist: number }
    >();
    const byProduct = new Map<string, { slug: string; households: number; totalQty: number }>();
    const byUtm = new Map<string, number>();

    for (const l of leads) {
      const events = l.funnelEvents;
      if (events.some((e) => e === 'popup_shown' || e.startsWith('popup_shown:'))) funnelStages.popup_shown += 1;
      if (events.some((e) => e === 'pincode_checked' || e.startsWith('pincode_checked:'))) funnelStages.pincode_checked += 1;
      if (events.some((e) => e === 'form_started' || e.startsWith('form_started:'))) funnelStages.form_started += 1;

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

      if (Array.isArray(l.products)) {
        for (const item of l.products as { slug?: string; monthlyQuantity?: number }[]) {
          if (!item?.slug) continue;
          const prod = byProduct.get(item.slug) ?? { slug: item.slug, households: 0, totalQty: 0 };
          prod.households += 1;
          prod.totalQty += Number(item.monthlyQuantity ?? 0);
          byProduct.set(item.slug, prod);
        }
      }
    }

    const total = leads.length;
    const serviceableCount = leads.filter((l) => l.serviceable).length;

    return {
      summary: {
        total,
        serviceable: serviceableCount,
        waitlist: total - serviceableCount,
        serviceablePct: total > 0 ? Math.round((serviceableCount / total) * 100) : 0,
        converted: byStatus.get('CONVERTED') ?? 0,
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
      bySource: [...bySource.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      byStatus: [...byStatus.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      byFrequency: [...byFrequency.entries()].map(([name, value]) => ({ name, value })),
      byUtm: [...byUtm.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    };
  }

  async createEnquiry(dto: CreateEnquiryDto, ip?: string) {
    const { website, ...data } = dto;
    if (website) {
      this.logger.warn('Enquiry honeypot triggered; ignoring');
      return { ok: true };
    }
    const enquiry = await this.prisma.enquiry.create({ data: { ...data, ip } });
    await this.activity.log({
      entity: 'ENQUIRY',
      entityId: enquiry.id,
      action: 'CREATED',
      summary: `New ${dto.kind.toLowerCase().replace('_', ' ')} enquiry from ${dto.name}`,
    });
    return { ok: true };
  }

  async listEnquiries(q: EnquiryQueryDto) {
    const where = { status: q.status, kind: q.kind };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.enquiry.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q) }),
      this.prisma.enquiry.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async updateEnquiry(id: string, dto: UpdateEnquiryDto, actor: AuthUser) {
    const e = await this.prisma.enquiry.update({ where: { id }, data: dto });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: id,
      action: 'STATUS_CHANGED',
      summary: `Enquiry from ${e.name} marked ${e.status.toLowerCase()}`,
    });
    return e;
  }
}
