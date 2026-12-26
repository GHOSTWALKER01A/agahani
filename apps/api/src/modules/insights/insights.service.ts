import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import {
  ExpansionWeightMapJsonSchema,
  ExpansionWeightsConfigSchema,
  LoyaltyScorePartsJsonSchema,
  LoyaltyWeightsConfigSchema,
  computeFarmerInsights,
  scoreWhereNextPlaces,
  type ExpansionPlaceMetrics,
  type FarmerInsightsResult,
  type SegmentSummaryResponse,
  type WhereNextResponse,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { withJobLock } from '../../core/database/job-lock';
import { parseCsvRows } from '../../core/utils/csv';
import { ActivityService } from '../activity/activity.service';
import { AiService } from '../../integrations/anthropic/ai.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type {
  AskInsightsDto,
  ImportAreaIndicatorsDto,
  SaveExpansionScenarioDto,
  WhereNextQueryDto,
} from './insights.dto';

@Injectable()
export class InsightsService {
  private readonly logger = new Logger(InsightsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly ai: AiService,
  ) {}

  async computeAndGetFarmerInsights(
    farmerId: string,
    forceRecompute = false,
  ): Promise<FarmerInsightsResult> {
    const farmer = await this.prisma.farmer.findFirst({
      where: { id: farmerId, deletedAt: null },
      include: {
        crops: true,
        parcels: true,
        procurementLots: { orderBy: { createdAt: 'desc' } },
        assistance: { where: { isRepayable: true, status: { not: 'CANCELLED' } } },
        broadcastItems: { where: { repliedText: { not: null } } },
        inboundMessages: true,
        scores: { orderBy: { computedOn: 'desc' }, take: 1 },
      },
    });
    if (!farmer) throw new NotFoundException('Farmer not found');

    const latestScore = farmer.scores[0];
    if (
      !forceRecompute &&
      latestScore &&
      Date.now() - latestScore.computedOn.getTime() < 12 * 3_600_000
    ) {
      const est = await this.prisma.productionEstimate.findMany({ where: { farmerId } });
      return {
        farmerId,
        farmerCode: farmer.code,
        supportNeed: latestScore.supportNeed,
        supportReasons: latestScore.supportReasons,
        loyaltyScore: latestScore.loyaltyScore,
        segment: latestScore.segment,
        lowConfidence: latestScore.lowConfidence,
        parts: LoyaltyScorePartsJsonSchema.parse(latestScore.parts),
        explanation: latestScore.explanation,
        nextStep: latestScore.nextStep,
        aiDrafted: latestScore.aiDrafted,
        estimates: est.map((e) => ({
          cropName: e.cropName,
          season: e.season,
          areaAcres: Number(e.areaAcres),
          areaSource: e.areaSource === 'MAPPED' ? 'MAPPED' : 'DECLARED',
          yieldSource: e.yieldSource === 'FARMER_HISTORY' ? 'FARMER_HISTORY' : 'DISTRICT_AVG',
          lowQuintal: Number(e.lowQuintal),
          highQuintal: Number(e.highQuintal),
          sanityFlags: e.sanityFlags,
        })),
        computedAt: latestScore.computedOn.toISOString(),
      };
    }

    const settings = await this.prisma.dashboardSettings
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);
    const weights = LoyaltyWeightsConfigSchema.parse(settings?.loyaltyWeights);

    const mappedAreaTotal = farmer.parcels.reduce((s, p) => s + Number(p.areaAcres), 0);
    const totalFarmArea = mappedAreaTotal > 0 ? mappedAreaTotal : Number(farmer.totalLandAcres);
    const estimatedSurplusQtl = farmer.crops.reduce(
      (s, c) => s + Number(c.marketableSurplusQuintal ?? 0),
      0,
    );
    const soldLastTwoKg = farmer.procurementLots.reduce((s, l) => s + Number(l.netWeightKg), 0);
    const distinctSeasons = new Set(
      farmer.procurementLots.map((l) => l.createdAt.toISOString().slice(0, 7)),
    );
    const passedLots = farmer.procurementLots.filter(
      (l) => Number(l.moisturePct) <= 14 && Number(l.foreignMatterPct) <= 2,
    ).length;
    const repaidCount = farmer.assistance.filter((a) => a.repaymentStatus === 'REPAID').length;
    const overdueCredit = farmer.assistance.some((a) => a.repaymentStatus === 'OVERDUE');

    // Note: fairness guardrail enforced — protected fields are never selected or passed.
    const computed = computeFarmerInsights(
      {
        landholdingClass: farmer.landholdingClass,
        totalLandAcres: Number(farmer.totalLandAcres),
        irrigatedLandAcres: farmer.irrigatedLandAcres ? Number(farmer.irrigatedLandAcres) : null,
        ownsTractor: farmer.ownsTractor,
        hasOutstandingLoan:
          farmer.hasOutstandingLoan ||
          farmer.assistance.some((a) => a.repaymentStatus !== 'REPAID'),
        schemesCount: farmer.schemes.length,
        incomeBand: farmer.annualFarmIncomeBand,
        soldLastTwoSeasonsKg: soldLastTwoKg,
        estimatedMarketableSurplusKg: estimatedSurplusQtl * 100,
        seasonsSuppliedCount: Math.min(4, distinctSeasons.size),
        seasonsGrownTargetCropCount: Math.max(1, farmer.crops.length),
        inactiveSeasonsCount:
          farmer.procurementLots.length === 0
            ? 0
            : Math.floor(
                (Date.now() - farmer.procurementLots[0]!.createdAt.getTime()) / (180 * 86_400_000),
              ),
        committedKg: 0,
        deliveredAgainstCommitmentKg: 0,
        totalLotsCount: farmer.procurementLots.length,
        passedIntakeLotsCount: passedLots,
        tookCredit: farmer.assistance.length > 0,
        repaymentsOnTimeRatio:
          farmer.assistance.length > 0 ? repaidCount / farmer.assistance.length : null,
        engagementEventsCount: farmer.broadcastItems.length + farmer.inboundMessages.length,
      },
      weights,
    );

    const supplyPct =
      estimatedSurplusQtl > 0
        ? Math.min(100, Math.round((soldLastTwoKg / (estimatedSurplusQtl * 100)) * 100))
        : null;
    const aiText = await this.ai.explainFarmerScore({
      farmerCode: farmer.code,
      segment: computed.segment,
      loyaltyScore: computed.loyaltyScore,
      supportNeed: computed.supportNeed,
      supplyPct,
      seasonsSupplied: distinctSeasons.size,
      overdueCredit,
    });

    const districtYields = await this.prisma.districtYield.findMany({
      where: {
        stateCode: farmer.stateCode,
        district: { equals: farmer.district, mode: 'insensitive' },
      },
    });

    const estimates: FarmerInsightsResult['estimates'] = farmer.crops.map((c) => {
      const areaAcres =
        mappedAreaTotal > 0 ? Math.min(Number(c.areaAcres), mappedAreaTotal) : Number(c.areaAcres);
      const areaSource: 'MAPPED' | 'DECLARED' = mappedAreaTotal > 0 ? 'MAPPED' : 'DECLARED';
      const distAvg = districtYields.find(
        (dy) => dy.cropName.toLowerCase() === c.cropName.toLowerCase(),
      );
      const fallbackYield = distAvg ? Number(distAvg.avgYieldQtlPerAcre) : 7.5;
      const recordedYieldQtl = c.lastSeasonYieldQuintal ? Number(c.lastSeasonYieldQuintal) : null;
      const yieldPerAcre =
        recordedYieldQtl !== null && areaAcres > 0 ? recordedYieldQtl / areaAcres : fallbackYield;
      const expectedProd = areaAcres * yieldPerAcre;
      const surplus = Number(c.marketableSurplusQuintal ?? expectedProd * 0.7);
      const flags: string[] = [];
      if (yieldPerAcre > fallbackYield * 3)
        flags.push('Recorded yield exceeds 3x district benchmark');
      if (surplus > expectedProd * 1.05)
        flags.push('Declared surplus exceeds expected total production');
      if (Number(c.areaAcres) > totalFarmArea * 1.05)
        flags.push('Crop area exceeds total farm landholding');

      return {
        cropName: c.cropName,
        season: c.season,
        areaAcres: Math.round(areaAcres * 100) / 100,
        areaSource,
        yieldSource: recordedYieldQtl !== null ? 'FARMER_HISTORY' : 'DISTRICT_AVG',
        lowQuintal: Math.round(surplus * 0.85 * 10) / 10,
        highQuintal: Math.round(surplus * 1.15 * 10) / 10,
        sanityFlags: flags,
      };
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.farmerScore.create({
        data: {
          farmerId,
          supportNeed: computed.supportNeed,
          supportReasons: computed.supportReasons,
          loyaltyScore: computed.loyaltyScore,
          segment: computed.segment,
          parts: computed.parts as unknown as Prisma.InputJsonValue,
          lowConfidence: computed.lowConfidence,
          explanation: aiText.data.explanation,
          nextStep: aiText.data.nextStep,
          aiDrafted: aiText.aiDrafted,
        },
      });
      await tx.productionEstimate.deleteMany({ where: { farmerId } });
      if (estimates.length) {
        await tx.productionEstimate.createMany({
          data: estimates.map((e) => ({
            farmerId,
            cropName: e.cropName,
            season: e.season as 'KHARIF' | 'RABI' | 'ZAID' | 'PERENNIAL',
            areaAcres: e.areaAcres,
            areaSource: e.areaSource,
            yieldSource: e.yieldSource,
            lowQuintal: e.lowQuintal,
            highQuintal: e.highQuintal,
            sanityFlags: e.sanityFlags,
          })),
        });
      }
      await tx.farmer.update({
        where: { id: farmerId },
        data: {
          loyaltySegment: computed.segment,
          loyaltyScore: computed.loyaltyScore,
          supportNeed: computed.supportNeed,
        },
      });
    });

    return {
      farmerId,
      farmerCode: farmer.code,
      supportNeed: computed.supportNeed,
      supportReasons: computed.supportReasons,
      loyaltyScore: computed.loyaltyScore,
      segment: computed.segment,
      lowConfidence: computed.lowConfidence,
      parts: computed.parts,
      explanation: aiText.data.explanation,
      nextStep: aiText.data.nextStep,
      aiDrafted: aiText.aiDrafted,
      estimates,
      computedAt: new Date().toISOString(),
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'insights-scores', timeZone: 'Asia/Kolkata' })
  async runNightlyScoringCron() {
    await withJobLock(this.prisma, 'insights:nightly_scores', this.logger, async () => {
      let cursor: string | undefined;
      while (true) {
        const batch = await this.prisma.farmer.findMany({
          where: { deletedAt: null },
          select: { id: true },
          orderBy: { id: 'asc' },
          take: 100,
          ...(cursor && { skip: 1, cursor: { id: cursor } }),
        });
        if (!batch.length) break;
        for (const f of batch) {
          await this.computeAndGetFarmerInsights(f.id, true).catch(() => undefined);
        }
        cursor = batch[batch.length - 1]!.id;
        if (batch.length < 100) break;
      }
    });
  }

  async getSegmentSummary(): Promise<SegmentSummaryResponse> {
    const grouped = await this.prisma.farmer.groupBy({
      by: ['district', 'loyaltySegment'],
      where: { deletedAt: null },
      _count: { _all: true },
    });
    const segCounts = new Map<SegmentSummaryResponse['bySegment'][number]['segment'], number>([
      ['CHAMPION', 0],
      ['RISING', 0],
      ['AT_RISK', 0],
      ['OCCASIONAL', 0],
      ['NEW', 0],
      ['DORMANT', 0],
    ]);
    const distMap = new Map<string, SegmentSummaryResponse['byDistrict'][number]>();

    for (const rowGroup of grouped) {
      const count = rowGroup._count._all;
      segCounts.set(rowGroup.loyaltySegment, (segCounts.get(rowGroup.loyaltySegment) ?? 0) + count);
      if (!distMap.has(rowGroup.district)) {
        distMap.set(rowGroup.district, {
          district: rowGroup.district,
          champion: 0,
          rising: 0,
          atRisk: 0,
          occasional: 0,
          newCount: 0,
          dormant: 0,
        });
      }
      const row = distMap.get(rowGroup.district)!;
      if (rowGroup.loyaltySegment === 'CHAMPION') row.champion += count;
      else if (rowGroup.loyaltySegment === 'RISING') row.rising += count;
      else if (rowGroup.loyaltySegment === 'AT_RISK') row.atRisk += count;
      else if (rowGroup.loyaltySegment === 'OCCASIONAL') row.occasional += count;
      else if (rowGroup.loyaltySegment === 'NEW') row.newCount += count;
      else row.dormant += count;
    }

    const atRiskTotal = segCounts.get('AT_RISK') ?? 0;
    const champTotal = segCounts.get('CHAMPION') ?? 0;
    const topAtRisk = Array.from(distMap.values()).sort((a, b) => b.atRisk - a.atRisk)[0];
    const weeklySummary = `${champTotal} Champions and ${segCounts.get('RISING') ?? 0} Rising farmers active this season. ${
      atRiskTotal > 0 && topAtRisk
        ? `${topAtRisk.atRisk} farmer(s) in ${topAtRisk.district} are currently At risk — prioritise field visits and mandi spread comparisons there.`
        : 'All sourcing districts show stable farmer retention.'
    }`;

    return {
      bySegment: Array.from(segCounts.entries()).map(([segment, count]) => ({ segment, count })),
      byDistrict: Array.from(distMap.values()).sort((a, b) => a.district.localeCompare(b.district)),
      weeklySummary,
      aiDrafted: false,
    };
  }

  async whereNext(
    q: WhereNextQueryDto,
    customWeights?: Record<string, number>,
  ): Promise<WhereNextResponse> {
    const areaType = q.mode === 'SELL' ? 'PINCODE' : 'BLOCK';
    const [rows, settings, scenarios] = await Promise.all([
      this.prisma.areaIndicator.findMany({ where: { areaType } }),
      this.prisma.dashboardSettings.findUnique({ where: { id: 'default' } }).catch(() => null),
      this.prisma.expansionScenario.findMany({
        where: { mode: q.mode },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const expWeights = ExpansionWeightsConfigSchema.parse(settings?.expansionWeights);
    const scenario = q.scenarioId ? scenarios.find((s) => s.id === q.scenarioId) : undefined;
    const weights: Record<string, number> =
      customWeights ??
      (scenario ? ExpansionWeightMapJsonSchema.parse(scenario.weights) : undefined) ??
      (q.mode === 'SELL' ? expWeights.sell : expWeights.source);

    const grouped = new Map<string, ExpansionPlaceMetrics>();
    for (const r of rows) {
      if (!grouped.has(r.areaCode)) {
        grouped.set(r.areaCode, {
          areaCode: r.areaCode,
          areaName: r.areaName,
          district: r.district ?? undefined,
          stateCode: r.stateCode?.trim(),
          indicators: {},
        });
      }
      grouped.get(r.areaCode)!.indicators[r.indicator] = {
        value: Number(r.value),
        unit: r.unit,
        source: r.source,
        year: r.year,
      };
    }

    const places = scoreWhereNextPlaces(Array.from(grouped.values()), weights);
    return {
      mode: q.mode,
      weights,
      places,
      scenarios: scenarios.map((s) => ({
        id: s.id,
        name: s.name,
        mode: s.mode,
        weights: ExpansionWeightMapJsonSchema.parse(s.weights),
      })),
    };
  }

  async saveScenario(dto: SaveExpansionScenarioDto, actor: AuthUser) {
    const created = await this.prisma.expansionScenario.create({
      data: {
        name: dto.name,
        mode: dto.mode,
        weights: dto.weights as Prisma.InputJsonValue,
        createdById: actor.id,
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: created.id,
      action: 'CREATED',
      summary: `Saved Where Next scenario "${dto.name}"`,
    });
    return created;
  }

  async askWhereNext(dto: AskInsightsDto) {
    const scored = await this.whereNext({ mode: dto.mode, scenarioId: dto.scenarioId });
    const res = await this.ai.answerExpansionQuestion({
      question: dto.question,
      mode: dto.mode,
      topPlaces: scored.places,
    });
    return { ...res.data, aiDrafted: res.aiDrafted, model: res.model };
  }

  async importIndicators(dto: ImportAreaIndicatorsDto, actor: AuthUser) {
    const { rows } = parseCsvRows(dto.csvText);
    if (!rows.length) throw new BadRequestException('CSV contains no rows');
    let saved = 0;
    for (const r of rows) {
      const v = r.values;
      if (!v.areaCode || !v.areaName || !v.indicator || !Number.isFinite(Number(v.value))) continue;
      await this.prisma.areaIndicator.upsert({
        where: {
          areaType_areaCode_indicator: {
            areaType: dto.areaType,
            areaCode: v.areaCode,
            indicator: v.indicator,
          },
        },
        create: {
          areaType: dto.areaType,
          areaCode: v.areaCode,
          areaName: v.areaName,
          district: v.district || undefined,
          stateCode: v.stateCode ? v.stateCode.toUpperCase().slice(0, 2) : undefined,
          indicator: v.indicator,
          value: Number(v.value),
          unit: v.unit || 'units',
          source: v.source || 'Admin CSV',
          year: Number(v.year) || new Date().getFullYear(),
        },
        update: {
          areaName: v.areaName,
          value: Number(v.value),
          unit: v.unit || 'units',
          source: v.source || 'Admin CSV',
          year: Number(v.year) || new Date().getFullYear(),
        },
      });
      saved++;
    }
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: actor.id,
      action: 'UPDATED',
      summary: `Imported ${saved} ${dto.areaType} expansion indicator(s)`,
    });
    return { saved };
  }
}
