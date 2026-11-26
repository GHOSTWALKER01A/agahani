import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  OPEN_REQUEST_STATUSES, stockHealth, type DashboardOverview, type StateCode,
} from '@agahani/shared';
import { buildXlsxWorkbook } from '../../common/utils/xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import { LeadSyncService } from '../public/lead-sync.service';
import { PublicService } from '../public/public.service';

const SEVERITY = { OUT: 0, CRITICAL: 1, LOW: 2, OK: 3 } as const;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leadSync: LeadSyncService,
    private readonly publicSvc: PublicService,
  ) {}

  async overview(): Promise<DashboardOverview> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const open = [...OPEN_REQUEST_STATUSES];
    const p = this.prisma;

    const [
      farmersTotal, farmersActive, farmersWomen, farmersNew, farmersGi,
      fposTotal, fposPartners, fposPipeline, fpoMembers,
      storesOperational, storesUpcoming,
      reqOpen, reqUrgent, reqOverdue, reqResolvedMonth, avgRes,
      economic, inKind, helped, repayable,
      surplus, types,
      farmersByState, fposByState, storesByState, openByState, assistanceByState,
      storePoints, fpoPoints, trend, byCategory, activity,
    ] = await Promise.all([
      p.farmer.count({ where: { deletedAt: null } }),
      p.farmer.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      p.farmer.count({ where: { deletedAt: null, gender: 'FEMALE' } }),
      p.farmer.count({ where: { deletedAt: null, createdAt: { gte: monthStart } } }),
      p.farmer.count({ where: { deletedAt: null, giAuthorisedUser: true } }),
      p.fpo.count({ where: { deletedAt: null } }),
      p.fpo.count({ where: { deletedAt: null, partnershipStatus: { in: ['MOU_SIGNED', 'ACTIVE'] } } }),
      p.fpo.count({ where: { deletedAt: null, partnershipStatus: { in: ['PROSPECT', 'IN_DISCUSSION', 'SAMPLING'] } } }),
      p.fpo.aggregate({ where: { deletedAt: null, partnershipStatus: { in: ['MOU_SIGNED', 'ACTIVE'] } }, _sum: { totalMembers: true } }),
      p.store.count({ where: { deletedAt: null, status: 'OPERATIONAL' } }),
      p.store.count({ where: { deletedAt: null, status: { in: ['PLANNED', 'UNDER_SETUP'] } } }),
      p.farmerRequest.count({ where: { status: { in: open } } }),
      p.farmerRequest.count({ where: { status: { in: open }, priority: 'URGENT' } }),
      p.farmerRequest.count({ where: { status: { in: open }, slaDueAt: { lt: now } } }),
      p.farmerRequest.count({ where: { status: { in: ['RESOLVED', 'CLOSED'] }, resolvedAt: { gte: monthStart } } }),
      p.$queryRaw<{ hours: number | null }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)::float AS hours
        FROM farmer_requests
        WHERE "resolvedAt" IS NOT NULL AND "status" IN ('RESOLVED', 'CLOSED') AND "resolvedAt" >= now() - interval '90 days'`,
      p.assistanceRecord.aggregate({ where: { nature: 'ECONOMIC', status: { not: 'CANCELLED' } }, _sum: { amountInr: true } }),
      p.assistanceRecord.aggregate({ where: { nature: 'IN_KIND', status: { not: 'CANCELLED' } }, _sum: { amountInr: true } }),
      p.$queryRaw<{ n: number }[]>`SELECT COUNT(DISTINCT "farmerId")::int AS n FROM assistance_records WHERE "status" <> 'CANCELLED'`,
      p.assistanceRecord.aggregate({
        where: { isRepayable: true, status: { not: 'CANCELLED' }, repaymentStatus: { notIn: ['REPAID', 'WRITTEN_OFF'] } },
        _sum: { amountInr: true, amountRepaidInr: true },
      }),
      p.farmerCrop.aggregate({ where: { farmer: { deletedAt: null } }, _sum: { marketableSurplusQuintal: true } }),
      p.resourceType.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, unit: true, currentStock: true, requiredQuantity: true, reorderLevel: true, avgCostInr: true, standardCostInr: true },
      }),
      p.farmer.groupBy({ by: ['stateCode'], where: { deletedAt: null }, _count: { _all: true } }),
      p.fpo.groupBy({ by: ['stateCode'], where: { deletedAt: null }, _count: { _all: true } }),
      p.store.groupBy({ by: ['stateCode'], where: { deletedAt: null, status: { not: 'CLOSED' } }, _count: { _all: true } }),
      p.$queryRaw<{ stateCode: string; n: number }[]>`
        SELECT COALESCE(f."stateCode", fp."stateCode") AS "stateCode", COUNT(*)::int AS n
        FROM farmer_requests r
        LEFT JOIN farmers f ON f.id = r."farmerId"
        LEFT JOIN fpos fp ON fp.id = r."fpoId"
        WHERE r."status" IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD')
        GROUP BY 1`,
      p.$queryRaw<{ stateCode: string; amount: number }[]>`
        SELECT COALESCE(f."stateCode", fp."stateCode") AS "stateCode", COALESCE(SUM(a."amountInr"), 0)::float AS amount
        FROM assistance_records a
        LEFT JOIN farmers f ON f.id = a."farmerId"
        LEFT JOIN fpos fp ON fp.id = a."fpoId"
        WHERE a."status" <> 'CANCELLED'
        GROUP BY 1`,
      p.store.findMany({
        where: { deletedAt: null, status: { not: 'CLOSED' } },
        select: { id: true, code: true, name: true, type: true, status: true, city: true, stateCode: true, latitude: true, longitude: true },
      }),
      p.fpo.findMany({
        where: { deletedAt: null, latitude: { not: null }, longitude: { not: null }, partnershipStatus: { not: 'ENDED' } },
        select: { id: true, code: true, name: true, partnershipStatus: true, district: true, stateCode: true, totalMembers: true, latitude: true, longitude: true },
      }),
      p.$queryRaw<{ month: string; opened: number; resolved: number }[]>`
        WITH months AS (
          SELECT generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') AS m
        )
        SELECT to_char(m.m, 'YYYY-MM') AS month,
          (SELECT COUNT(*)::int FROM farmer_requests r WHERE date_trunc('month', r."createdAt") = m.m) AS opened,
          (SELECT COUNT(*)::int FROM farmer_requests r WHERE r."resolvedAt" IS NOT NULL AND r."status" IN ('RESOLVED', 'CLOSED')
             AND date_trunc('month', r."resolvedAt") = m.m) AS resolved
        FROM months m ORDER BY m.m`,
      p.farmerRequest.groupBy({ by: ['category'], where: { status: { in: open } }, _count: { _all: true } }),
      p.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: { id: true, entity: true, entityId: true, action: true, summary: true, createdAt: true, actor: { select: { id: true, name: true } } },
      }),
    ]);

    // Stock
    const typed = types.map((t) => {
      const current = Number(t.currentStock);
      const required = Number(t.requiredQuantity);
      const reorder = Number(t.reorderLevel);
      return {
        id: t.id, code: t.code, name: t.name, unit: t.unit,
        currentStock: current, requiredQuantity: required, reorderLevel: reorder,
        health: stockHealth(current, reorder, required),
        value: current * Number(t.avgCostInr ?? t.standardCostInr ?? 0),
      };
    });
    const alerts = typed.filter((t) => t.health !== 'OK').sort((a, b) => SEVERITY[a.health] - SEVERITY[b.health]);

    // States
    const states = new Map<string, DashboardOverview['states'][number]>();
    const row = (code: string) => {
      const c = code.trim();
      if (!states.has(c)) states.set(c, { stateCode: c as StateCode, farmers: 0, fpos: 0, stores: 0, openRequests: 0, assistanceInr: 0 });
      return states.get(c)!;
    };
    farmersByState.forEach((r) => (row(r.stateCode).farmers = r._count._all));
    fposByState.forEach((r) => (row(r.stateCode).fpos = r._count._all));
    storesByState.forEach((r) => (row(r.stateCode).stores = r._count._all));
    openByState.filter((r) => r.stateCode).forEach((r) => (row(r.stateCode).openRequests = r.n));
    assistanceByState.filter((r) => r.stateCode).forEach((r) => (row(r.stateCode).assistanceInr = r.amount));

    return {
      generatedAt: now.toISOString(),
      kpis: {
        farmers: { total: farmersTotal, active: farmersActive, women: farmersWomen, newThisMonth: farmersNew, giAuthorised: farmersGi },
        fpos: { total: fposTotal, partners: fposPartners, members: fpoMembers._sum.totalMembers ?? 0, inPipeline: fposPipeline },
        stores: { operational: storesOperational, upcoming: storesUpcoming },
        requests: {
          open: reqOpen, urgent: reqUrgent, overdue: reqOverdue, resolvedThisMonth: reqResolvedMonth,
          avgResolutionHours: avgRes[0]?.hours ? Math.round(avgRes[0].hours) : null,
        },
        assistance: {
          economicInr: Number(economic._sum.amountInr ?? 0),
          inKindValueInr: Number(inKind._sum.amountInr ?? 0),
          farmersHelped: helped[0]?.n ?? 0,
          outstandingInr: Math.max(0, Number(repayable._sum.amountInr ?? 0) - Number(repayable._sum.amountRepaidInr ?? 0)),
        },
        resources: {
          alerts: alerts.length,
          stockValueInr: Math.round(typed.reduce((s, t) => s + t.value, 0)),
          sourcingPotentialQuintal: Number(surplus._sum.marketableSurplusQuintal ?? 0),
        },
      },
      states: [...states.values()].sort((a, b) => b.farmers + b.fpos * 10 - (a.farmers + a.fpos * 10)),
      map: {
        stores: storePoints.map((s) => ({ ...s, stateCode: s.stateCode as StateCode, latitude: Number(s.latitude), longitude: Number(s.longitude) })),
        fpos: fpoPoints.map((f) => ({ ...f, stateCode: f.stateCode as StateCode, latitude: Number(f.latitude), longitude: Number(f.longitude) })),
      },
      requestTrend: trend,
      requestsByCategory: byCategory.map((c) => ({ category: c.category, open: c._count._all })).sort((a, b) => b.open - a.open),
      stockAlerts: alerts.slice(0, 8).map(({ value: _v, ...a }) => a),
      recentActivity: activity.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    };
  }

  /**
   * Unified business telemetry across Landing Page Leads, Farmers, FPOs,
   * Procurement Lots, Inventory, Assistance, Broadcasts, and AI Ops for `/workspace`.
   */
  async workspace() {
    const p = this.prisma;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);

    const [
      overview,
      leadAnalytics,
      sheetStatus,
      loyaltySegments,
      supportBreakdown,
      procurementLots,
      broadcasts,
      assistanceRepay,
      aiCalls30d,
      zonesTotal,
      zonesLive,
      labReportsCount,
    ] = await Promise.all([
      this.overview(),
      this.publicSvc.leadAnalytics(),
      this.leadSync.getSyncStatus(),
      p.farmer.groupBy({ by: ['loyaltySegment'], where: { deletedAt: null }, _count: { _all: true } }),
      p.farmer.groupBy({ by: ['supportNeed'], where: { deletedAt: null, supportNeed: { not: null } }, _count: { _all: true } }),
      p.procurementLot.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          createdAt: true,
          netWeightKg: true,
          agahaniPremiumPerQtl: true,
          grossAmountInr: true,
          netPayableInr: true,
          payoutStatus: true,
          resourceType: { select: { name: true, code: true } },
        },
      }),
      p.broadcast.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          code: true,
          title: true,
          channel: true,
          status: true,
          totalRecipients: true,
          deliveredCount: true,
          readCount: true,
          replyCount: true,
          failedCount: true,
          actualCostInr: true,
          createdAt: true,
        },
      }),
      p.assistanceRecord.aggregate({
        where: { status: { not: 'CANCELLED' } },
        _sum: { amountInr: true, amountRepaidInr: true, farmerBenefitInr: true },
        _count: { _all: true },
      }),
      p.aiCall.aggregate({
        where: { createdAt: { gte: thirtyDaysAgo } },
        _sum: { costInr: true, inputTokens: true, outputTokens: true },
        _count: { _all: true },
      }),
      p.deliveryZone.count({ where: { isActive: true } }),
      p.deliveryZone.count({ where: { isActive: true, status: 'LIVE' } }),
      p.labReport.count(),
    ]);

    // Aggregate procurement by month and commodity
    const procByMonth = new Map<string, { month: string; weightQtl: number; grossInr: number; netPayableInr: number; lots: number }>();
    const procByCrop = new Map<string, { commodity: string; weightQtl: number; grossInr: number; lots: number }>();
    let totalWeightQtl = 0;
    let totalProcGrossInr = 0;
    let paidLots = 0;

    for (const lot of procurementLots) {
      const qtl = Number(lot.netWeightKg) / 100;
      const gross = Number(lot.grossAmountInr);
      const net = Number(lot.netPayableInr);
      totalWeightQtl += qtl;
      totalProcGrossInr += gross;
      if (lot.payoutStatus === 'PAID') paidLots += 1;

      const m = lot.createdAt.toISOString().slice(0, 7);
      const mb = procByMonth.get(m) ?? { month: m, weightQtl: 0, grossInr: 0, netPayableInr: 0, lots: 0 };
      mb.weightQtl = Number((mb.weightQtl + qtl).toFixed(2));
      mb.grossInr = Math.round(mb.grossInr + gross);
      mb.netPayableInr = Math.round(mb.netPayableInr + net);
      mb.lots += 1;
      procByMonth.set(m, mb);

      const crop = lot.resourceType?.name ?? 'Grain';
      const cb = procByCrop.get(crop) ?? { commodity: crop, weightQtl: 0, grossInr: 0, lots: 0 };
      cb.weightQtl = Number((cb.weightQtl + qtl).toFixed(2));
      cb.grossInr = Math.round(cb.grossInr + gross);
      cb.lots += 1;
      procByCrop.set(crop, cb);
    }

    const totalBroadcasts = broadcasts.length;
    const totalDelivered = broadcasts.reduce((s, b) => s + b.deliveredCount, 0);
    const totalRead = broadcasts.reduce((s, b) => s + b.readCount, 0);
    const totalReplies = broadcasts.reduce((s, b) => s + b.replyCount, 0);

    return {
      generatedAt: new Date().toISOString(),
      overview,
      leads: {
        analytics: leadAnalytics,
        sheetStatus,
        zones: { total: zonesTotal, live: zonesLive, waitlistZones: Math.max(0, zonesTotal - zonesLive) },
        labReportsCount,
      },
      farmers: {
        loyaltySegments: loyaltySegments.map((s) => ({ segment: s.loyaltySegment, count: s._count._all })),
        supportBreakdown: supportBreakdown.map((s) => ({ level: s.supportNeed ?? 'NONE', count: s._count._all })),
      },
      procurement: {
        totalLots: procurementLots.length,
        paidLots,
        totalWeightQtl: Number(totalWeightQtl.toFixed(2)),
        totalGrossInr: Math.round(totalProcGrossInr),
        monthlyTrend: [...procByMonth.values()].slice(-8),
        byCommodity: [...procByCrop.values()].sort((a, b) => b.weightQtl - a.weightQtl),
      },
      broadcasts: {
        totalCampaigns: totalBroadcasts,
        delivered: totalDelivered,
        read: totalRead,
        replies: totalReplies,
        campaigns: broadcasts.map((b) => ({
          code: b.code,
          title: b.title,
          channel: b.channel,
          status: b.status,
          recipients: b.totalRecipients,
          delivered: b.deliveredCount,
          read: b.readCount,
          replies: b.replyCount,
          failed: b.failedCount,
          costInr: Number(b.actualCostInr),
          createdAt: b.createdAt.toISOString(),
        })),
      },
      assistance: {
        totalRecords: assistanceRepay._count._all,
        disbursedInr: Math.round(Number(assistanceRepay._sum.amountInr ?? 0)),
        repaidInr: Math.round(Number(assistanceRepay._sum.amountRepaidInr ?? 0)),
        farmerBenefitInr: Math.round(Number(assistanceRepay._sum.farmerBenefitInr ?? 0)),
      },
      ai: {
        calls30d: aiCalls30d._count._all,
        spendInr30d: Number(Number(aiCalls30d._sum.costInr ?? 0).toFixed(2)),
        tokens30d: (aiCalls30d._sum.inputTokens ?? 0) + (aiCalls30d._sum.outputTokens ?? 0),
      },
    };
  }

  /** Builds a multi-sheet Master Agahani Excel Workbook (.xlsx) combining every live table. */
  async buildWorkspaceWorkbookBuffer(): Promise<Buffer> {
    const p = this.prisma;
    const [workspace, leads, zones, farmers, fpos, lots, stocks, broadcasts] = await Promise.all([
      this.workspace(),
      p.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      p.deliveryZone.findMany({ orderBy: [{ status: 'asc' }, { pincode: 'asc' }] }),
      p.farmer.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 2500,
        include: { fpo: { select: { name: true } } },
      }),
      p.fpo.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' } }),
      p.procurementLot.findMany({
        orderBy: { createdAt: 'desc' },
        take: 2500,
        include: {
          farmer: { select: { code: true, firstName: true, lastName: true } },
          fpo: { select: { name: true } },
          resourceType: { select: { name: true } },
          store: { select: { name: true } },
        },
      }),
      p.resourceType.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
      p.broadcast.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }),
    ]);

    const { overview, leads: leadsTelemetry, procurement, assistance, ai } = workspace;

    return buildXlsxWorkbook([
      {
        name: 'Executive KPIs',
        headers: ['Domain', 'Metric', 'Value', 'Notes'],
        columnBands: [0, 1, 3, 5],
        rows: [
          ['Landing Page', 'Total Leads Captured', leadsTelemetry.analytics.summary.total, 'Website popup & waitlist'],
          ['Landing Page', 'Serviceable Leads', leadsTelemetry.analytics.summary.serviceable, `${leadsTelemetry.analytics.summary.serviceablePct}% serviceable rate`],
          ['Landing Page', 'Waitlist Leads', leadsTelemetry.analytics.summary.waitlist, 'Outside live delivery pincodes'],
          ['Landing Page', 'Active Delivery Zones', leadsTelemetry.zones.live, `${leadsTelemetry.zones.total} total configured`],
          ['Landing Page', 'Spreadsheet Provider', leadsTelemetry.sheetStatus.provider, leadsTelemetry.sheetStatus.sheetWebUrl ?? 'Local OOXML .xlsx'],
          ['Farmers', 'Registered Farmers', overview.kpis.farmers.total, `${overview.kpis.farmers.women} women · ${overview.kpis.farmers.giAuthorised} GI authorised`],
          ['FPOs', 'Partner FPOs', overview.kpis.fpos.partners, `${overview.kpis.fpos.members} member farmers`],
          ['Stores', 'Operational Hubs', overview.kpis.stores.operational, `${overview.kpis.stores.upcoming} upcoming`],
          ['Procurement', 'Total Lots Procured', procurement.totalLots, `${procurement.paidLots} paid out`],
          ['Procurement', 'Total Net Weight (Qtl)', procurement.totalWeightQtl, `Gross ₹${procurement.totalGrossInr}`],
          ['Assistance', 'Total Disbursed (INR)', assistance.disbursedInr, `Repaid ₹${assistance.repaidInr}`],
          ['Inventory', 'Stock Valuation (INR)', overview.kpis.resources.stockValueInr, `${overview.kpis.resources.alerts} low/critical alerts`],
          ['Requests', 'Open Service Requests', overview.kpis.requests.open, `${overview.kpis.requests.overdue} overdue SLA`],
          ['AI Operations', 'AI Spend Last 30d (INR)', ai.spendInr30d, `${ai.calls30d} calls · ${ai.tokens30d} tokens`],
        ],
      },
      {
        name: 'Landing Leads',
        columnBands: [0, 0, 0, 5, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 4, 5, 5],
        headers: [
          'Lead Code',
          'Created',
          'Source',
          'Status',
          'Name',
          'Mobile',
          'Email',
          'Pincode',
          'City',
          'State',
          'Locality',
          'Serviceable',
          'Products',
          'Frequency',
          'UTM Source',
          'Note',
          'Sync Status',
        ],
        rows: leads.map((l) => [
          l.code,
          l.createdAt.toISOString().slice(0, 16).replace('T', ' '),
          l.source,
          l.status,
          l.name,
          l.mobile,
          l.email ?? '',
          l.pincode,
          l.city ?? '',
          l.state ?? '',
          l.locality,
          l.serviceable ? 'Yes' : 'No',
          Array.isArray(l.products)
            ? (l.products as { slug?: string; monthlyQuantity?: number; unit?: string }[])
                .map((x) => (x.monthlyQuantity ? `${x.slug} ${x.monthlyQuantity} ${x.unit ?? 'kg'}` : x.slug))
                .join('; ')
            : '',
          l.frequency ?? '',
          l.utmSource ?? '',
          l.note ?? '',
          l.sheetSyncStatus,
        ]),
      },
      {
        name: 'Pincode Demand',
        columnBands: [2, 2, 2, 0, 3, 5],
        headers: ['Pincode', 'City', 'Locality', 'Total Leads', 'Serviceable Leads', 'Waitlist Leads'],
        rows: leadsTelemetry.analytics.pincodeDemand.map((d) => [
          d.pincode,
          d.city,
          d.locality,
          d.total,
          d.serviceable,
          d.waitlist,
        ]),
      },
      {
        name: 'Delivery Zones',
        columnBands: [2, 2, 2, 2, 5, 4, 4, 3, 3],
        headers: ['Pincode', 'Locality', 'City', 'State', 'Status', 'Delivery Days', 'Order Cutoff', 'Min Order (INR)', 'Fee (INR)'],
        rows: zones.map((z) => [
          z.pincode,
          z.locality,
          z.city,
          z.state,
          z.status,
          z.deliveryDays.join(', '),
          z.orderCutoff ?? '',
          z.minimumOrderInr ? Number(z.minimumOrderInr) : '',
          z.deliveryFeeInr ? Number(z.deliveryFeeInr) : '',
        ]),
      },
      {
        name: 'Farmers',
        columnBands: [0, 1, 1, 1, 2, 2, 2, 2, 3, 4, 5, 5, 5, 5],
        headers: ['Code', 'Name', 'Gender', 'Phone', 'Village', 'Block', 'District', 'State', 'Land (Acres)', 'FPO', 'Loyalty Segment', 'Loyalty Score', 'Support Need', 'Status'],
        rows: farmers.map((f) => [
          f.code,
          [f.firstName, f.lastName].filter(Boolean).join(' '),
          f.gender,
          f.phone,
          f.village,
          f.block,
          f.district,
          f.stateCode,
          Number(f.totalLandAcres),
          f.fpo?.name ?? '',
          f.loyaltySegment,
          f.loyaltyScore ?? '',
          f.supportNeed ?? '',
          f.status,
        ]),
      },
      {
        name: 'FPOs',
        columnBands: [0, 1, 1, 2, 2, 5, 3, 3, 4, 3],
        headers: ['Code', 'Name', 'Legal Form', 'District', 'State', 'Partnership', 'Members', 'Women Members', 'Commodities', 'Supply Capacity (Qtl)'],
        rows: fpos.map((f) => [
          f.code,
          f.name,
          f.legalForm,
          f.district,
          f.stateCode,
          f.partnershipStatus,
          f.totalMembers,
          f.womenMembers ?? '',
          f.primaryCommodities.join(', '),
          f.annualSupplyCapacityQuintal ? Number(f.annualSupplyCapacityQuintal) : '',
        ]),
      },
      {
        name: 'Procurement Lots',
        columnBands: [0, 0, 2, 2, 1, 1, 3, 3, 3, 3, 3, 5],
        headers: ['Lot Code', 'Date', 'Commodity', 'Store', 'Farmer', 'FPO', 'Net Weight (Kg)', 'Mandi Rate (/Qtl)', 'Premium (/Qtl)', 'Gross (INR)', 'Net Payable (INR)', 'Payout Status'],
        rows: lots.map((lot) => [
          lot.code,
          lot.createdAt.toISOString().slice(0, 10),
          lot.resourceType?.name ?? '',
          lot.store?.name ?? '',
          lot.farmer ? `${lot.farmer.code} ${lot.farmer.firstName}` : '',
          lot.fpo?.name ?? '',
          Number(lot.netWeightKg),
          Number(lot.mandiModalPerQtl),
          Number(lot.agahaniPremiumPerQtl),
          Number(lot.grossAmountInr),
          Number(lot.netPayableInr),
          lot.payoutStatus,
        ]),
      },
      {
        name: 'Stock & Resources',
        columnBands: [0, 1, 1, 3, 3, 3, 3, 5],
        headers: ['Code', 'Name', 'Unit', 'Current Stock', 'Reorder Level', 'Required Qty', 'Avg Cost (INR)', 'Health'],
        rows: stocks.map((s) => {
          const cur = Number(s.currentStock);
          const reo = Number(s.reorderLevel);
          const req = Number(s.requiredQuantity);
          return [s.code, s.name, s.unit, cur, reo, req, Number(s.avgCostInr ?? s.standardCostInr ?? 0), stockHealth(cur, reo, req)];
        }),
      },
      {
        name: 'Broadcasts',
        columnBands: [0, 1, 4, 5, 3, 2, 2, 2, 5, 3, 0],
        headers: ['Code', 'Title', 'Channel', 'Status', 'Recipients', 'Delivered', 'Read', 'Replies', 'Failed', 'Cost (INR)', 'Created'],
        rows: broadcasts.map((b) => [
          b.code,
          b.title,
          b.channel,
          b.status,
          b.totalRecipients,
          b.deliveredCount,
          b.readCount,
          b.replyCount,
          b.failedCount,
          Number(b.actualCostInr),
          b.createdAt.toISOString().slice(0, 16).replace('T', ' '),
        ]),
      },
    ]);
  }

  async saveWorkspaceSnapshot() {
    const dir = resolve(process.cwd(), 'exports');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const filePath = resolve(dir, 'agahani-workspace.xlsx');
    const buf = await this.buildWorkspaceWorkbookBuffer();
    writeFileSync(filePath, buf);
    return {
      ok: true,
      path: 'exports/agahani-workspace.xlsx',
      bytes: buf.byteLength,
      sheetCount: 9,
      generatedAt: new Date().toISOString(),
    };
  }
}
