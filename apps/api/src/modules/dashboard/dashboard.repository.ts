import { Injectable } from '@nestjs/common';
import { OPEN_REQUEST_STATUSES } from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';

/** Encapsulates dashboard SQL aggregations and multi-domain overview queries. */
@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  fetchOverviewQueries(now: Date, monthStart: Date) {
    const open = [...OPEN_REQUEST_STATUSES];
    const p = this.prisma;

    return Promise.all([
      p.farmer.count({ where: { deletedAt: null } }),
      p.farmer.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      p.farmer.count({ where: { deletedAt: null, gender: 'FEMALE' } }),
      p.farmer.count({ where: { deletedAt: null, createdAt: { gte: monthStart } } }),
      p.farmer.count({ where: { deletedAt: null, giAuthorisedUser: true } }),
      p.fpo.count({ where: { deletedAt: null } }),
      p.fpo.count({
        where: { deletedAt: null, partnershipStatus: { in: ['MOU_SIGNED', 'ACTIVE'] } },
      }),
      p.fpo.count({
        where: {
          deletedAt: null,
          partnershipStatus: { in: ['PROSPECT', 'IN_DISCUSSION', 'SAMPLING'] },
        },
      }),
      p.fpo.aggregate({
        where: { deletedAt: null, partnershipStatus: { in: ['MOU_SIGNED', 'ACTIVE'] } },
        _sum: { totalMembers: true },
      }),
      p.store.count({ where: { deletedAt: null, status: 'OPERATIONAL' } }),
      p.store.count({ where: { deletedAt: null, status: { in: ['PLANNED', 'UNDER_SETUP'] } } }),
      p.farmerRequest.count({ where: { status: { in: open } } }),
      p.farmerRequest.count({ where: { status: { in: open }, priority: 'URGENT' } }),
      p.farmerRequest.count({ where: { status: { in: open }, slaDueAt: { lt: now } } }),
      p.farmerRequest.count({
        where: { status: { in: ['RESOLVED', 'CLOSED'] }, resolvedAt: { gte: monthStart } },
      }),
      p.$queryRaw<{ hours: number | null }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)::float AS hours
        FROM farmer_requests
        WHERE "resolvedAt" IS NOT NULL AND "status" IN ('RESOLVED', 'CLOSED') AND "resolvedAt" >= now() - interval '90 days'`,
      p.assistanceRecord.aggregate({
        where: { nature: 'ECONOMIC', status: { not: 'CANCELLED' } },
        _sum: { amountInr: true },
      }),
      p.assistanceRecord.aggregate({
        where: { nature: 'IN_KIND', status: { not: 'CANCELLED' } },
        _sum: { amountInr: true },
      }),
      p.$queryRaw<
        { n: number }[]
      >`SELECT COUNT(DISTINCT "farmerId")::int AS n FROM assistance_records WHERE "status" <> 'CANCELLED'`,
      p.assistanceRecord.aggregate({
        where: {
          isRepayable: true,
          status: { not: 'CANCELLED' },
          repaymentStatus: { notIn: ['REPAID', 'WRITTEN_OFF'] },
        },
        _sum: { amountInr: true, amountRepaidInr: true },
      }),
      p.farmerCrop.aggregate({
        where: { farmer: { deletedAt: null } },
        _sum: { marketableSurplusQuintal: true },
      }),
      p.resourceType.findMany({
        where: { isActive: true },
        select: {
          id: true,
          code: true,
          name: true,
          unit: true,
          currentStock: true,
          requiredQuantity: true,
          reorderLevel: true,
          avgCostInr: true,
          standardCostInr: true,
        },
      }),
      p.farmer.groupBy({ by: ['stateCode'], where: { deletedAt: null }, _count: { _all: true } }),
      p.fpo.groupBy({ by: ['stateCode'], where: { deletedAt: null }, _count: { _all: true } }),
      p.store.groupBy({
        by: ['stateCode'],
        where: { deletedAt: null, status: { not: 'CLOSED' } },
        _count: { _all: true },
      }),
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
        select: {
          id: true,
          code: true,
          name: true,
          type: true,
          status: true,
          city: true,
          stateCode: true,
          latitude: true,
          longitude: true,
        },
      }),
      p.fpo.findMany({
        where: {
          deletedAt: null,
          latitude: { not: null },
          longitude: { not: null },
          partnershipStatus: { not: 'ENDED' },
        },
        select: {
          id: true,
          code: true,
          name: true,
          partnershipStatus: true,
          district: true,
          stateCode: true,
          totalMembers: true,
          latitude: true,
          longitude: true,
        },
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
      p.farmerRequest.groupBy({
        by: ['category'],
        where: { status: { in: open } },
        _count: { _all: true },
      }),
      p.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          entity: true,
          entityId: true,
          action: true,
          summary: true,
          createdAt: true,
          actor: { select: { id: true, name: true } },
        },
      }),
    ]);
  }
}
