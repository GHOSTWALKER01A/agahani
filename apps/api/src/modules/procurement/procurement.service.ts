import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { calculateProcurementSettlement, type ProcurementLotItem } from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CodeService } from '../../common/utils/code.service';
import { paginate, skipTake } from '../../common/utils/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import type { CreateProcurementLotDto, ProcurementQueryDto, UpdatePayoutStatusDto } from './procurement.dto';

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  async listLots(q: ProcurementQueryDto) {
    const where: Prisma.ProcurementLotWhereInput = {
      ...(q.farmerId && { farmerId: q.farmerId }),
      ...(q.fpoId && { fpoId: q.fpoId }),
      ...(q.storeId && { storeId: q.storeId }),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.procurementLot.findMany({
        where,
        include: {
          farmer: { select: { id: true, code: true, firstName: true, lastName: true } },
          fpo: { select: { id: true, name: true } },
          resourceType: { select: { id: true, code: true, name: true, unit: true } },
          store: { select: { id: true, name: true } },
          batch: { select: { batchCode: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...skipTake(q),
      }),
      this.prisma.procurementLot.count({ where }),
    ]);

    const items: ProcurementLotItem[] = rows.map((r) => ({
      id: r.id,
      code: r.code,
      farmer: r.farmer,
      fpo: r.fpo,
      resourceType: r.resourceType,
      store: r.store,
      batchCode: r.batch?.batchCode ?? null,
      grossWeightKg: Number(r.grossWeightKg),
      moisturePct: Number(r.moisturePct),
      foreignMatterPct: Number(r.foreignMatterPct),
      brokenGrainsPct: Number(r.brokenGrainsPct),
      netWeightKg: Number(r.netWeightKg),
      mandiModalPerQtl: Number(r.mandiModalPerQtl),
      agahaniPremiumPerQtl: Number(r.agahaniPremiumPerQtl),
      qualityDeductionInr: Number(r.qualityDeductionInr),
      grossAmountInr: Number(r.grossAmountInr),
      creditDeductedInr: Number(r.creditDeductedInr),
      netPayableInr: Number(r.netPayableInr),
      payoutStatus: r.payoutStatus,
      createdAt: r.createdAt.toISOString(),
    }));

    return paginate(items, total, q);
  }

  /**
   * Intake a procurement lot from a farmer or FPO:
   *  1. Computes moisture (>12%) and foreign matter (>1%) weight deductions transparently.
   *  2. Creates a traceable RAW_LOT Batch record + inward StockMovement + store StockBalance.
   *  3. Automatically records a PRICE_PREMIUM AssistanceRecord when Agahani pays above mandi modal.
   */
  async createLot(dto: CreateProcurementLotDto, actor: AuthUser) {
    const [rt, store] = await Promise.all([
      this.prisma.resourceType.findUnique({ where: { id: dto.resourceTypeId } }),
      this.prisma.store.findFirst({ where: { id: dto.storeId, deletedAt: null } }),
    ]);
    if (!rt) throw new BadRequestException('Selected resource type not found');
    if (!store) throw new BadRequestException('Selected store / collection point not found');

    let giEligible = false;
    let fpoId = dto.fpoId;
    if (dto.farmerId) {
      const farmer = await this.prisma.farmer.findFirst({
        where: { id: dto.farmerId, deletedAt: null },
        select: { fpoId: true, giAuthorisedUser: true },
      });
      if (!farmer) throw new BadRequestException('Selected farmer not found');
      giEligible = farmer.giAuthorisedUser;
      fpoId ??= farmer.fpoId ?? undefined;
    }

    if (fpoId) {
      const fpo = await this.prisma.fpo.findFirst({
        where: { id: fpoId, deletedAt: null },
        select: { name: true, giAuthorisedUser: true, qualityBand: true },
      });
      if (!fpo) throw new BadRequestException('Selected FPO not found');
      giEligible = giEligible || fpo.giAuthorisedUser;
      if (fpo.qualityBand === 'HIGH_RISK') {
        const isAdmin = actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN';
        if (!isAdmin || !dto.overrideReason?.trim()) {
          throw new BadRequestException(
            `Procurement from ${fpo.name} is paused (High risk quality band). Only an admin with a written override reason may record a lot.`,
          );
        }
      }
    }

    const totalRatePerQtl = dto.mandiModalPerQtl + dto.agahaniPremiumPerQtl;
    const { netWeightKg, qualityDeductionInr, grossAmountInr, creditDeductedInr, netPayableInr, farmerBenefitInr, ratePerKg } =
      calculateProcurementSettlement({
        grossWeightKg: dto.grossWeightKg,
        moisturePct: dto.moisturePct,
        foreignMatterPct: dto.foreignMatterPct,
        mandiModalPerQtl: dto.mandiModalPerQtl,
        agahaniPremiumPerQtl: dto.agahaniPremiumPerQtl,
        deductCreditInr: dto.deductCreditInr,
      });

    return this.prisma.$transaction(async (tx) => {
      const lotCode = await this.codes.procurementLot(tx);
      const batchCode = await this.codes.batch(tx);

      const locked = await tx.$queryRaw<{ id: string; currentStock: number; avgCostInr: number | null; unit: string }[]>`
        SELECT id, "currentStock"::float AS "currentStock", "avgCostInr"::float AS "avgCostInr", unit::text AS unit
        FROM resource_types WHERE id = ${dto.resourceTypeId} FOR UPDATE`;
      const lockedRt = locked[0];
      if (!lockedRt) throw new NotFoundException('Resource type missing');

      const movementQty = lockedRt.unit === 'QUINTAL' ? Math.round((netWeightKg / 100) * 1000) / 1000 : netWeightKg;
      const unitCostInr = lockedRt.unit === 'QUINTAL' ? totalRatePerQtl : Math.round(ratePerKg * 100) / 100;
      const newBalance = Math.round((lockedRt.currentStock + movementQty) * 1000) / 1000;
      const newAvgCost =
        newBalance > 0
          ? ((lockedRt.currentStock * (lockedRt.avgCostInr ?? unitCostInr)) + movementQty * unitCostInr) / newBalance
          : unitCostInr;

      const batch = await tx.batch.create({
        data: {
          batchCode,
          stage: 'RAW_LOT',
          resourceTypeId: dto.resourceTypeId,
          storeId: dto.storeId,
          farmerId: dto.farmerId,
          fpoId,
          quantityKg: netWeightKg,
          unitCostInr: Math.round(ratePerKg * 100) / 100,
          giEligible,
        },
      });

      await tx.stockMovement.create({
        data: {
          resourceTypeId: dto.resourceTypeId,
          type: dto.farmerId ? 'INWARD_FARMER' : 'INWARD_FPO',
          quantity: movementQty,
          signedQuantity: movementQty,
          balanceAfter: newBalance,
          unitCostInr,
          storeId: dto.storeId,
          sourceFarmerId: dto.farmerId,
          sourceFpoId: fpoId,
          batchCode,
          harvestSeason: dto.harvestSeason,
          reference: lotCode,
          notes: dto.notes,
          recordedById: actor.id,
        },
      });

      await tx.resourceType.update({
        where: { id: dto.resourceTypeId },
        data: { currentStock: newBalance, avgCostInr: Math.round(newAvgCost * 100) / 100 },
      });

      await tx.stockBalance.upsert({
        where: { resourceTypeId_storeId: { resourceTypeId: dto.resourceTypeId, storeId: dto.storeId } },
        create: { resourceTypeId: dto.resourceTypeId, storeId: dto.storeId, quantity: movementQty },
        update: { quantity: { increment: movementQty } },
      });

      let assistanceId: string | undefined;
      if (dto.agahaniPremiumPerQtl > 0) {
        const premiumInr = farmerBenefitInr;
        const astCode = await this.codes.assistance(tx);
        const ast = await tx.assistanceRecord.create({
          data: {
            code: astCode,
            farmerId: dto.farmerId,
            fpoId,
            nature: 'ECONOMIC',
            type: 'PRICE_PREMIUM',
            title: `Procurement premium on ${lotCode} (${batchCode})`,
            resourceTypeId: dto.resourceTypeId,
            quantity: movementQty,
            unit: rt.unit,
            amountInr: premiumInr,
            farmerBenefitInr: premiumInr,
            status: 'DELIVERED',
            deliveredOn: new Date(),
            season: dto.harvestSeason,
            recordedById: actor.id,
          },
        });
        assistanceId = ast.id;
      }

      const lot = await tx.procurementLot.create({
        data: {
          code: lotCode,
          farmerId: dto.farmerId,
          fpoId,
          resourceTypeId: dto.resourceTypeId,
          storeId: dto.storeId,
          batchId: batch.id,
          grossWeightKg: dto.grossWeightKg,
          moisturePct: dto.moisturePct,
          foreignMatterPct: dto.foreignMatterPct,
          brokenGrainsPct: dto.brokenGrainsPct,
          netWeightKg,
          mandiModalPerQtl: dto.mandiModalPerQtl,
          agahaniPremiumPerQtl: dto.agahaniPremiumPerQtl,
          qualityDeductionInr,
          grossAmountInr,
          creditDeductedInr,
          netPayableInr,
          assistanceId,
          notes: dto.notes,
          recordedById: actor.id,
        },
        include: {
          farmer: { select: { id: true, code: true, firstName: true, lastName: true } },
          fpo: { select: { id: true, name: true } },
          resourceType: { select: { id: true, code: true, name: true, unit: true } },
          store: { select: { id: true, name: true } },
          batch: { select: { batchCode: true } },
        },
      });

      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'RESOURCE',
          entityId: lot.id,
          action: 'CREATED',
          summary: `Procured ${netWeightKg} kg (${lotCode} · batch ${batchCode}), net payable ₹${netPayableInr.toLocaleString('en-IN')}`,
          meta: { lotCode, batchCode, mandiModalPerQtl: dto.mandiModalPerQtl, agahaniPremiumPerQtl: dto.agahaniPremiumPerQtl },
        },
        tx,
      );

      return lot;
    });
  }

  async updatePayoutStatus(id: string, dto: UpdatePayoutStatusDto, actor: AuthUser) {
    const existing = await this.prisma.procurementLot.findUnique({ where: { id }, select: { id: true, code: true, payoutStatus: true } });
    if (!existing) throw new NotFoundException('Procurement lot not found');
    if (existing.payoutStatus === 'PAID') {
      throw new BadRequestException('Paid procurement lots are locked and cannot change payout status');
    }
    if (existing.payoutStatus === 'APPROVED' && dto.payoutStatus === 'PENDING') {
      throw new BadRequestException('Approved payouts cannot revert to PENDING');
    }

    const lot = await this.prisma.procurementLot.update({
      where: { id },
      data: { payoutStatus: dto.payoutStatus },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'RESOURCE',
      entityId: id,
      action: 'STATUS_CHANGED',
      summary: `Procurement lot ${lot.code} payout marked ${dto.payoutStatus.toLowerCase()}`,
    });
    return lot;
  }
}
