import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export interface LockedResourceTypeRow {
  id: string;
  currentStock: number;
  avgCostInr: number | null;
  unit: string;
}

/** Isolates pessimistic row-locking queries during procurement settlement transactions. */
@Injectable()
export class ProcurementRepository {
  async lockResourceTypeForUpdate(
    tx: Prisma.TransactionClient,
    resourceTypeId: string,
  ): Promise<LockedResourceTypeRow> {
    const locked = await tx.$queryRaw<LockedResourceTypeRow[]>`
      SELECT id, "currentStock"::float AS "currentStock", "avgCostInr"::float AS "avgCostInr", unit::text AS unit
      FROM resource_types WHERE id = ${resourceTypeId} FOR UPDATE`;
    const row = locked[0];
    if (!row) throw new NotFoundException('Resource type missing');
    return row;
  }
}
