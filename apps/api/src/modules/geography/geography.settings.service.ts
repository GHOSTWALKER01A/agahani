import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_EXPANSION_WEIGHTS,
  DEFAULT_LOCAL_LAND_UNITS,
  DEFAULT_LOYALTY_WEIGHTS,
  DEFAULT_QUALITY_PENALTIES,
  ExpansionWeightsConfigSchema,
  LocalUnitsJsonSchema,
  LoyaltyWeightsConfigSchema,
  QualityPenaltiesConfigSchema,
  type DashboardSettingsData,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type { UpdateDashboardSettingsDto } from './geography.dto';

/** Reads and updates scoring weights, messaging cost rates, and daily AI spend cap. */
@Injectable()
export class GeographySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async getSettings(): Promise<DashboardSettingsData> {
    const [row, calls] = await Promise.all([
      this.prisma.dashboardSettings.upsert({
        where: { id: 'default' },
        create: {
          id: 'default',
          loyaltyWeights: DEFAULT_LOYALTY_WEIGHTS as unknown as Prisma.InputJsonValue,
          qualityPenalties: DEFAULT_QUALITY_PENALTIES as unknown as Prisma.InputJsonValue,
          expansionWeights: DEFAULT_EXPANSION_WEIGHTS as unknown as Prisma.InputJsonValue,
          localUnits: DEFAULT_LOCAL_LAND_UNITS as unknown as Prisma.InputJsonValue,
        },
        update: {},
      }),
      this.prisma.aiCall.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    ]);

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const todaySpend = await this.prisma.aiCall.aggregate({
      where: { createdAt: { gte: startOfDay } },
      _sum: { costInr: true },
    });

    return {
      loyaltyWeights: LoyaltyWeightsConfigSchema.parse(row.loyaltyWeights),
      qualityPenalties: QualityPenaltiesConfigSchema.parse(row.qualityPenalties),
      expansionWeights: ExpansionWeightsConfigSchema.parse(row.expansionWeights),
      localUnits: LocalUnitsJsonSchema.parse(row.localUnits),
      whatsappCostPerMsgInr: Number(row.whatsappCostPerMsgInr),
      smsCostPerMsgInr: Number(row.smsCostPerMsgInr),
      autoApprovePriceAlert: row.autoApprovePriceAlert,
      dailyAiSpendCapInr: Number(row.dailyAiSpendCapInr),
      todayAiSpendInr: Number(todaySpend._sum.costInr ?? 0),
      processorNotice:
        'Anthropic API acts strictly as an isolated data processor; farmer names and mobiles are stripped before AI calls.',
      recentAiCalls: calls.map((c) => ({
        id: c.id,
        task: c.task,
        model: c.model,
        tokens: c.inputTokens + c.outputTokens,
        costInr: Number(c.costInr),
        latencyMs: c.latencyMs,
        outcome: c.outcome,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async updateSettings(dto: UpdateDashboardSettingsDto, actor: AuthUser) {
    const updated = await this.prisma.dashboardSettings.update({
      where: { id: 'default' },
      data: {
        ...(dto.loyaltyWeights && {
          loyaltyWeights: dto.loyaltyWeights as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.qualityPenalties && {
          qualityPenalties: dto.qualityPenalties as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.whatsappCostPerMsgInr !== undefined && {
          whatsappCostPerMsgInr: dto.whatsappCostPerMsgInr,
        }),
        ...(dto.smsCostPerMsgInr !== undefined && { smsCostPerMsgInr: dto.smsCostPerMsgInr }),
        ...(dto.autoApprovePriceAlert !== undefined && {
          autoApprovePriceAlert: dto.autoApprovePriceAlert,
        }),
        ...(dto.dailyAiSpendCapInr !== undefined && { dailyAiSpendCapInr: dto.dailyAiSpendCapInr }),
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: 'default',
      action: 'UPDATED',
      summary: 'Updated dashboard scoring weights, message rates & AI cap',
    });
    return updated;
  }
}
