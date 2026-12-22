import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { humanize, type LatestPrice } from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { latestPrices } from './price.utils';

export interface LockedResourceTypeRow {
  id: string;
  currentStock: number;
  avgCostInr: number | null;
  packSizeKg: number | null;
  code: string;
  name: string;
  unit: string;
}

/** Isolates raw SQL locking and price-series queries for the resources domain. */
@Injectable()
export class ResourcesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async lockResourceTypeForUpdate(
    tx: Prisma.TransactionClient,
    resourceTypeId: string,
  ): Promise<LockedResourceTypeRow> {
    const locked = await tx.$queryRaw<LockedResourceTypeRow[]>`
      SELECT id, "currentStock"::float AS "currentStock", "avgCostInr"::float AS "avgCostInr",
             "packSizeKg"::float AS "packSizeKg", code, name, unit::text AS unit
      FROM resource_types WHERE id = ${resourceTypeId} FOR UPDATE`;
    const type = locked[0];
    if (!type) throw new NotFoundException('Resource type not found');
    return type;
  }

  async lockStoreBalanceForUpdate(
    tx: Prisma.TransactionClient,
    resourceTypeId: string,
    storeId: string,
    storeName: string,
    requiredQuantity: number,
    unitLabel: string,
  ): Promise<number> {
    const lockedSrc = await tx.$queryRaw<{ id: string; quantity: number }[]>`
      SELECT id, quantity::float AS quantity
      FROM stock_balances
      WHERE "resourceTypeId" = ${resourceTypeId} AND "storeId" = ${storeId}
      FOR UPDATE`;
    const currentSrc = lockedSrc[0]?.quantity ?? 0;
    if (currentSrc < requiredQuantity) {
      throw new BadRequestException(
        `${storeName} has only ${currentSrc} ${humanize(unitLabel)} available`,
      );
    }
    return currentSrc;
  }

  latestPricesByType(ids: string[]): Promise<Map<string, LatestPrice>> {
    return latestPrices(this.prisma, ids);
  }

  async modalPriceSeriesSince(
    ids: string[],
    since: Date,
  ): Promise<{ resourceTypeId: string; priceDate: Date; modal: number }[]> {
    if (!ids.length) return [];
    return this.prisma.$queryRaw<{ resourceTypeId: string; priceDate: Date; modal: number }[]>`
      SELECT "resourceTypeId", "priceDate", AVG("modalPriceInr")::float AS modal
      FROM market_prices
      WHERE "resourceTypeId" IN (${Prisma.join(ids)}) AND "priceDate" >= ${since}
      GROUP BY 1, 2 ORDER BY 2`;
  }
}
