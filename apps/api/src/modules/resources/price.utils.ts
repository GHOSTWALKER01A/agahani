import { Prisma, type Unit } from '@prisma/client';
import type { LatestPrice, StateCode } from '@agahani/shared';
import type { PrismaService } from '../../core/database/prisma.service';

interface PriceRow {
  resourceTypeId: string;
  market: string;
  stateCode: string;
  minPriceInr: number;
  maxPriceInr: number;
  modalPriceInr: number;
  priceDate: Date;
  source: string;
  rn: bigint | number;
}

/** Latest price per resource type, plus the change against the previous record. */
export async function latestPrices(
  prisma: PrismaService,
  ids: string[],
): Promise<Map<string, LatestPrice>> {
  const out = new Map<string, LatestPrice>();
  if (!ids.length) return out;
  const rows = await prisma.$queryRaw<PriceRow[]>`
    SELECT * FROM (
      SELECT mp."resourceTypeId", mp."market", mp."stateCode",
             mp."minPriceInr"::float AS "minPriceInr", mp."maxPriceInr"::float AS "maxPriceInr",
             mp."modalPriceInr"::float AS "modalPriceInr", mp."priceDate", mp."source"::text AS "source",
             ROW_NUMBER() OVER (PARTITION BY mp."resourceTypeId" ORDER BY mp."priceDate" DESC, mp."createdAt" DESC) AS rn
      FROM market_prices mp
      WHERE mp."resourceTypeId" IN (${Prisma.join(ids)})
    ) t
    WHERE t.rn <= 2`;

  for (const r of rows.filter((x) => Number(x.rn) === 1)) {
    const prev = rows.find((x) => x.resourceTypeId === r.resourceTypeId && Number(x.rn) === 2);
    out.set(r.resourceTypeId, {
      modalPriceInr: r.modalPriceInr,
      minPriceInr: r.minPriceInr,
      maxPriceInr: r.maxPriceInr,
      market: r.market,
      stateCode: r.stateCode.trim() as StateCode,
      priceDate: r.priceDate.toISOString(),
      source: r.source as LatestPrice['source'],
      previousModalPriceInr: prev?.modalPriceInr ?? null,
      changePct:
        prev && prev.modalPriceInr > 0
          ? Math.round(((r.modalPriceInr - prev.modalPriceInr) / prev.modalPriceInr) * 1000) / 10
          : null,
    });
  }
  return out;
}

/** Our weighted-average cost converted to ₹/quintal so it can sit next to mandi prices. */
export function costPerQuintal(
  avgCost: number | null,
  unit: Unit,
  packSizeKg: number | null,
): number | null {
  if (avgCost === null) return null;
  switch (unit) {
    case 'KG':
      return avgCost * 100;
    case 'QUINTAL':
      return avgCost;
    case 'TONNE':
      return avgCost / 10;
    default:
      return packSizeKg ? (avgCost / packSizeKg) * 100 : null;
  }
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 60);
