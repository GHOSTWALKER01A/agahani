import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import {
  ASSISTANCE_NATURES,
  humanize,
  sanitizeCsvCell,
  type AssistanceSummary,
  type StateCode,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { withAdvisoryLock } from '../../core/database/advisory-lock';
import { CodeService } from '../../core/utils/code.service';
import { orderBy, paginate, skipTake } from '../../core/http/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ASSISTANCE_LIST_SELECT } from './assistance.select';
import type {
  AssistanceQueryDto,
  CreateAssistanceDto,
  RecordRepaymentDto,
  UpdateAssistanceDto,
} from './assistance.dto';

const SORTABLE = ['createdAt', 'deliveredOn', 'amountInr', 'code'] as const;

@Injectable()
export class AssistanceService {
  private readonly logger = new Logger(AssistanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  async create(dto: CreateAssistanceDto, actor: AuthUser) {
    if (
      dto.farmerId &&
      !(await this.prisma.farmer.findFirst({
        where: { id: dto.farmerId, deletedAt: null },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('The selected farmer does not exist');
    }
    if (
      dto.fpoId &&
      !(await this.prisma.fpo.findFirst({
        where: { id: dto.fpoId, deletedAt: null },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('The selected FPO does not exist');
    }
    if (
      dto.requestId &&
      !(await this.prisma.farmerRequest.findUnique({
        where: { id: dto.requestId },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('The linked request does not exist');
    }

    return this.prisma.$transaction(async (tx) => {
      const code = await this.codes.assistance(tx);
      const record = await tx.assistanceRecord.create({
        data: {
          ...dto,
          code,
          repaymentStatus: dto.isRepayable ? 'DUE' : 'NOT_APPLICABLE',
          recordedById: actor.id,
        },
        select: ASSISTANCE_LIST_SELECT,
      });
      if (dto.requestId) {
        await tx.requestEvent.create({
          data: {
            requestId: dto.requestId,
            type: 'ASSISTANCE_LINKED',
            actorId: actor.id,
            body: `${code}: ${record.title}`,
          },
        });
      }
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'ASSISTANCE',
          entityId: record.id,
          action: 'CREATED',
          summary: `${code}: ${humanize(record.type)} — ${record.title}`,
        },
        tx,
      );
      return record;
    });
  }

  private buildWhere(q: Partial<AssistanceQueryDto>): Prisma.AssistanceRecordWhereInput {
    const search = q.search?.trim();
    const and: Prisma.AssistanceRecordWhereInput[] = [];
    if (q.stateCode)
      and.push({
        OR: [{ farmer: { stateCode: q.stateCode } }, { fpo: { stateCode: q.stateCode } }],
      });
    if (q.from || q.to) and.push({ deliveredOn: { gte: q.from, lte: q.to } });
    if (search) {
      and.push({
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
          { farmer: { firstName: { contains: search, mode: 'insensitive' } } },
          { fpo: { name: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }
    return {
      nature: q.nature,
      type: q.type,
      status: q.status,
      repaymentStatus: q.repaymentStatus,
      farmerId: q.farmerId,
      fpoId: q.fpoId,
      requestId: q.requestId,
      AND: and,
    };
  }

  async findAll(q: AssistanceQueryDto) {
    const where = this.buildWhere(q);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.assistanceRecord.findMany({
        where,
        select: ASSISTANCE_LIST_SELECT,
        orderBy: orderBy(SORTABLE, q.sortBy, q.sortOrder),
        ...skipTake(q),
      }),
      this.prisma.assistanceRecord.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async findOne(id: string) {
    const record = await this.prisma.assistanceRecord.findUnique({
      where: { id },
      select: {
        ...ASSISTANCE_LIST_SELECT,
        description: true,
        interestRatePct: true,
        season: true,
        fundingSource: true,
        evidenceUrls: true,
        notes: true,
        verifiedAt: true,
        recordedBy: { select: { id: true, name: true } },
        verifiedBy: { select: { id: true, name: true } },
        repayments: {
          orderBy: { paidOn: 'desc' },
          select: {
            id: true,
            amountInr: true,
            paidOn: true,
            mode: true,
            reference: true,
            notes: true,
            createdAt: true,
          },
        },
      },
    });
    if (!record) throw new NotFoundException('Assistance record not found');
    return record;
  }

  async update(id: string, dto: UpdateAssistanceDto, actor: AuthUser) {
    const existing = await this.prisma.assistanceRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Assistance record not found');
    if (existing.status === 'VERIFIED')
      throw new BadRequestException('Verified records are locked. Ask an admin to correct them.');
    const repayableNow = dto.isRepayable ?? existing.isRepayable;
    const record = await this.prisma.assistanceRecord.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.isRepayable !== undefined && {
          repaymentStatus: repayableNow
            ? Number(existing.amountRepaidInr) > 0
              ? 'PARTIALLY_REPAID'
              : 'DUE'
            : 'NOT_APPLICABLE',
        }),
      },
      select: ASSISTANCE_LIST_SELECT,
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ASSISTANCE',
      entityId: id,
      action: 'UPDATED',
      summary: `Updated ${record.code}`,
    });
    return record;
  }

  async verify(id: string, actor: AuthUser) {
    const existing = await this.prisma.assistanceRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Assistance record not found');
    if (existing.status !== 'DELIVERED')
      throw new BadRequestException('Only delivered help can be verified');
    if (existing.recordedById === actor.id && actor.role !== 'SUPER_ADMIN') {
      throw new BadRequestException('Someone other than the person who recorded it must verify it');
    }
    const record = await this.prisma.assistanceRecord.update({
      where: { id },
      data: { status: 'VERIFIED', verifiedById: actor.id, verifiedAt: new Date() },
      select: ASSISTANCE_LIST_SELECT,
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ASSISTANCE',
      entityId: id,
      action: 'VERIFIED',
      summary: `Verified ${record.code}`,
    });
    return record;
  }

  async recordRepayment(id: string, dto: RecordRepaymentDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.assistanceRecord.findUnique({ where: { id } });
      if (!record) throw new NotFoundException('Assistance record not found');
      if (!record.isRepayable) throw new BadRequestException('This help is not repayable');
      if (record.repaymentStatus === 'REPAID' || record.repaymentStatus === 'WRITTEN_OFF') {
        throw new BadRequestException('This record is already settled');
      }
      const principal = Number(record.amountInr ?? 0);
      const ceiling = principal * (1 + Number(record.interestRatePct ?? 0) / 100);
      const repaid = Number(record.amountRepaidInr) + dto.amountInr;
      if (repaid > ceiling + 0.01)
        throw new BadRequestException(`This would exceed the amount due (₹${ceiling.toFixed(2)})`);

      await tx.assistanceRepayment.create({
        data: { ...dto, assistanceId: id, recordedById: actor.id },
      });
      const updated = await tx.assistanceRecord.update({
        where: { id },
        data: {
          amountRepaidInr: repaid,
          repaymentStatus: repaid + 0.01 >= principal ? 'REPAID' : 'PARTIALLY_REPAID',
        },
        select: ASSISTANCE_LIST_SELECT,
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'ASSISTANCE',
          entityId: id,
          action: 'REPAYMENT',
          summary: `₹${dto.amountInr.toLocaleString('en-IN')} repaid on ${record.code} (${humanize(dto.mode).toLowerCase()})`,
        },
        tx,
      );
      return updated;
    });
  }

  async summary(q: Partial<AssistanceQueryDto>): Promise<AssistanceSummary> {
    const where: Prisma.AssistanceRecordWhereInput = {
      ...this.buildWhere(q),
      status: { not: 'CANCELLED' },
    };
    const sumFor = (extra: Prisma.AssistanceRecordWhereInput) =>
      this.prisma.assistanceRecord.aggregate({
        where: { AND: [where, extra] },
        _sum: { amountInr: true, farmerBenefitInr: true, amountRepaidInr: true },
        _count: { _all: true },
      });

    const [all, economic, inKind, service, repayable, overdue, byType, filteredRecords] =
      await Promise.all([
        sumFor({}),
        sumFor({ nature: 'ECONOMIC' }),
        sumFor({ nature: 'IN_KIND' }),
        sumFor({ nature: 'SERVICE' }),
        sumFor({ isRepayable: true, repaymentStatus: { not: 'WRITTEN_OFF' } }),
        sumFor({ repaymentStatus: 'OVERDUE' }),
        this.prisma.assistanceRecord.groupBy({
          by: ['type', 'nature'],
          where,
          _count: { _all: true },
          _sum: { amountInr: true },
        }),
        this.prisma.assistanceRecord.findMany({
          where,
          select: {
            farmerId: true,
            fpoId: true,
            nature: true,
            amountInr: true,
            deliveredOn: true,
            createdAt: true,
            farmer: { select: { stateCode: true } },
            fpo: { select: { stateCode: true } },
          },
        }),
      ]);

    const farmerIds = new Set<string>();
    const fpoIds = new Set<string>();
    const months: AssistanceSummary['byMonth'] = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        IN_KIND: 0,
        ECONOMIC: 0,
        SERVICE: 0,
      });
    }
    const monthLookup = new Map(months.map((m) => [m.month, m]));
    const byStateMap = new Map<string, { count: number; amountInr: number }>();

    for (const row of filteredRecords) {
      if (row.farmerId) farmerIds.add(row.farmerId);
      if (row.fpoId) fpoIds.add(row.fpoId);
      const amount = Number(row.amountInr ?? 0);
      const effectiveDate = row.deliveredOn ?? row.createdAt;
      const monthKey = `${effectiveDate.getFullYear()}-${String(effectiveDate.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthLookup.get(monthKey);
      if (bucket && (ASSISTANCE_NATURES as readonly string[]).includes(row.nature)) {
        bucket[row.nature as 'IN_KIND' | 'ECONOMIC' | 'SERVICE'] += amount;
      }
      const stateCode = (row.farmer?.stateCode ?? row.fpo?.stateCode)?.trim();
      if (stateCode) {
        const entry = byStateMap.get(stateCode) ?? { count: 0, amountInr: 0 };
        entry.count += 1;
        entry.amountInr += amount;
        byStateMap.set(stateCode, entry);
      }
    }

    const byState = [...byStateMap.entries()].map(([stateCode, vals]) => ({
      stateCode: stateCode as StateCode,
      count: vals.count,
      amountInr: vals.amountInr,
    }));

    const repayableAmount = Number(repayable._sum.amountInr ?? 0);
    const repaidAmount = Number(repayable._sum.amountRepaidInr ?? 0);
    return {
      totals: {
        records: all._count._all,
        economicInr: Number(economic._sum.amountInr ?? 0),
        inKindValueInr: Number(inKind._sum.amountInr ?? 0),
        serviceCount: service._count._all,
        farmerBenefitInr: Number(all._sum.farmerBenefitInr ?? 0),
        farmersHelped: farmerIds.size,
        fposHelped: fpoIds.size,
        repayableInr: repayableAmount,
        repaidInr: repaidAmount,
        outstandingInr: Math.max(0, repayableAmount - repaidAmount),
        overdueInr: Math.max(
          0,
          Number(overdue._sum.amountInr ?? 0) - Number(overdue._sum.amountRepaidInr ?? 0),
        ),
      },
      byType: byType
        .map((r) => ({
          type: r.type,
          nature: r.nature,
          count: r._count._all,
          amountInr: Number(r._sum.amountInr ?? 0),
        }))
        .sort((a, b) => b.amountInr - a.amountInr),
      byMonth: months,
      byState: byState.map((r) => ({
        ...r,
        stateCode: r.stateCode as AssistanceSummary['byState'][number]['stateCode'],
      })),
    };
  }

  /** Audit export. Capped at 10,000 rows; filter by date range for larger periods. */
  async exportCsv(q: Partial<AssistanceQueryDto>): Promise<string> {
    const rows = await this.prisma.assistanceRecord.findMany({
      where: this.buildWhere(q),
      select: {
        ...ASSISTANCE_LIST_SELECT,
        fundingSource: true,
        verifiedAt: true,
        recordedBy: { select: { name: true } },
        verifiedBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10_000,
    });
    const header = [
      'Code',
      'Delivered on',
      'Beneficiary',
      'Farmer code',
      'State',
      'Nature',
      'Type',
      'Title',
      'Quantity',
      'Unit',
      'Amount (INR)',
      'Farmer benefit (INR)',
      'Repayable',
      'Repaid (INR)',
      'Repayment status',
      'Status',
      'Funding source',
      'Request',
      'Recorded by',
      'Verified by',
      'Verified at',
    ];
    const lines = rows.map((r) =>
      [
        r.code,
        r.deliveredOn,
        r.farmer ? `${r.farmer.firstName} ${r.farmer.lastName ?? ''}`.trim() : r.fpo?.name,
        r.farmer?.code,
        r.farmer?.stateCode,
        humanize(r.nature),
        humanize(r.type),
        r.title,
        r.quantity?.toString(),
        r.unit,
        r.amountInr?.toString(),
        r.farmerBenefitInr?.toString(),
        r.isRepayable ? 'Yes' : 'No',
        r.amountRepaidInr.toString(),
        humanize(r.repaymentStatus),
        humanize(r.status),
        r.fundingSource,
        r.request?.ticketNo,
        r.recordedBy?.name,
        r.verifiedBy?.name,
        r.verifiedAt,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
    return '\uFEFF' + [header.join(','), ...lines].join('\n');
  }

  /** Daily at 06:00 IST: flag repayments past their due date (advisory-locked across instances). */
  @Cron('0 0 6 * * *', { name: 'assistance-overdue', timeZone: 'Asia/Kolkata' })
  async markOverdue() {
    await withAdvisoryLock(this.prisma, 'cron:assistance-overdue', this.logger, async () => {
      const today = new Date(new Date().toISOString().slice(0, 10));
      const { count } = await this.prisma.assistanceRecord.updateMany({
        where: {
          isRepayable: true,
          repaymentStatus: { in: ['DUE', 'PARTIALLY_REPAID'] },
          repaymentDueDate: { lt: today },
          status: { not: 'CANCELLED' },
        },
        data: { repaymentStatus: 'OVERDUE' },
      });
      if (count) this.logger.log(`Marked ${count} repayment(s) as overdue`);
    });
  }
}
