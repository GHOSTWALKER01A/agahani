import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, Tx } from '../../core/database/prisma.service';

export type ActivityEntity =
  'FARMER' | 'FPO' | 'REQUEST' | 'ASSISTANCE' | 'RESOURCE' | 'STORE' | 'USER' | 'PRICE' | 'ENQUIRY';

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: an activity-log failure must not break the business action. */
  async log(
    entry: {
      actorId?: string | null;
      entity: ActivityEntity;
      entityId: string;
      action: string;
      summary: string;
      meta?: Prisma.InputJsonValue;
    },
    tx?: Tx,
  ) {
    try {
      await (tx ?? this.prisma).activityLog.create({
        data: {
          actorId: entry.actorId ?? null,
          entity: entry.entity,
          entityId: entry.entityId,
          action: entry.action,
          summary: entry.summary,
          meta: entry.meta,
        },
      });
    } catch (e) {
      this.logger.warn(`Could not write activity log: ${(e as Error).message}`);
    }
  }
}
