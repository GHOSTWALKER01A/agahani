import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';

/** Isolates FPO SQL queries that compute unit-converted inbound supply weights. */
@Injectable()
export class FposRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getSuppliedQuantityKg(fpoId: string): Promise<number> {
    const supplied = await this.prisma.$queryRaw<{ kg: number }[]>`
      SELECT COALESCE(SUM(sm."quantity" * CASE rt."unit"
        WHEN 'KG' THEN 1 WHEN 'QUINTAL' THEN 100 WHEN 'TONNE' THEN 1000
        ELSE COALESCE(rt."packSizeKg", 0) END), 0)::float AS kg
      FROM stock_movements sm JOIN resource_types rt ON rt.id = sm."resourceTypeId"
      WHERE sm."sourceFpoId" = ${fpoId} AND sm."type" = 'INWARD_FPO'`;
    return Number(supplied[0]?.kg ?? 0);
  }
}
