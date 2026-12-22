import { Injectable } from '@nestjs/common';
import type {
  PublicNetwork,
  PublicProductItem,
  ServiceabilityResult,
  StateCode,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type { DeliveryZoneDto } from './public.dto';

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

/** Public storefront reads & pincode delivery zone configuration for agahani.in. */
@Injectable()
export class PublicStorefrontService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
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
      this.prisma.farmer.count({
        where: { deletedAt: null, status: { in: ['ONBOARDED', 'ACTIVE'] } },
      }),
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
    const [products, publishedReports] = await Promise.all([
      this.prisma.product.findMany({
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
      }),
      this.prisma.labReport.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { millingDate: 'desc' },
        select: { productSlug: true, batchCode: true, millingDate: true, sourcingDistrict: true },
      }),
    ]);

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
      const packSizeLabel =
        packSizeKg >= 1 ? `${packSizeKg} kg` : `${Math.round(packSizeKg * 1000)} g`;
      const pricePerKgInr =
        packSizeKg > 0 && sellingPriceInr > 0
          ? Math.round((sellingPriceInr / packSizeKg) * 10) / 10
          : 0;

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
    const zone = await this.prisma.retry(() =>
      this.prisma.deliveryZone.findUnique({ where: { pincode } }),
    );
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

  deliveryZones() {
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
}
