import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  STOCK_DIRECTION, humanize, stockHealth, type BatchGenealogyResult, type MarketBoardRow,
  type ResourceTypeItem, type StockBalanceItem,
} from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CodeService } from '../../common/utils/code.service';
import { paginate, skipTake } from '../../common/utils/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { costPerQuintal, latestPrices, slugify } from './price.utils';
import type {
  CreateMarketPriceDto, CreateProductDto, CreateResourceTypeDto, CreateStockMovementDto,
  MarketPriceQueryDto, ResourceTypeQueryDto, StockMovementQueryDto, StoreTransferDto,
  UpdateProductDto, UpdateResourceTypeDto,
} from './resources.dto';

const n = (v: Prisma.Decimal | number | null | undefined) => (v === null || v === undefined ? null : Number(v));

@Injectable()
export class ResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  // ---------------- Products ----------------
  listProducts() {
    return this.prisma.product.findMany({
      include: { _count: { select: { resourceTypes: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createProduct(dto: CreateProductDto, actor: AuthUser) {
    const product = await this.prisma.product.create({ data: { ...dto, slug: slugify(dto.name) } });
    await this.activity.log({ actorId: actor.id, entity: 'RESOURCE', entityId: product.id, action: 'CREATED', summary: `Added product ${product.name}` });
    return product;
  }

  updateProduct(id: string, dto: UpdateProductDto) {
    return this.prisma.product.update({ where: { id }, data: { ...dto, ...(dto.name && { slug: slugify(dto.name) }) } });
  }

  // ---------------- Resource types ----------------
  async listTypes(q: ResourceTypeQueryDto): Promise<{ items: ResourceTypeItem[]; summary: { typeCount: number; stockValueInr: number; shortfallTypes: number; outOfStock: number; critical: number } }> {
    const search = q.search?.trim();
    const types = await this.prisma.resourceType.findMany({
      where: {
        productId: q.productId,
        stage: q.stage,
        giIndication: q.giIndication,
        ...(q.includeInactive ? {} : { isActive: true }),
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { variety: { contains: search, mode: 'insensitive' } },
            { product: { name: { contains: search, mode: 'insensitive' } } },
          ],
        }),
      },
      include: { product: { select: { id: true, name: true, nameHi: true, sortOrder: true } } },
      orderBy: [{ product: { sortOrder: 'asc' } }, { stage: 'asc' }, { name: 'asc' }],
    });
    const ids = types.map((t) => t.id);
    const [prices, lastMoves] = await Promise.all([
      latestPrices(this.prisma, ids),
      ids.length
        ? this.prisma.stockMovement.groupBy({ by: ['resourceTypeId'], where: { resourceTypeId: { in: ids } }, _max: { occurredAt: true } })
        : Promise.resolve([] as { resourceTypeId: string; _max: { occurredAt: Date | null } }[]),
    ]);
    const lastMoveMap = new Map(lastMoves.map((m) => [m.resourceTypeId, m._max.occurredAt]));

    let items: ResourceTypeItem[] = types.map((t) => {
      const current = Number(t.currentStock);
      const required = Number(t.requiredQuantity);
      const reorder = Number(t.reorderLevel);
      return {
        id: t.id,
        code: t.code,
        name: t.name,
        nameHi: t.nameHi,
        variety: t.variety,
        grade: t.grade,
        stage: t.stage,
        unit: t.unit,
        packSizeKg: n(t.packSizeKg),
        currentStock: current,
        requiredQuantity: required,
        reorderLevel: reorder,
        shortfall: Math.max(0, required - current),
        coveragePct: required > 0 ? Math.min(100, Math.round((current / required) * 1000) / 10) : 100,
        health: stockHealth(current, reorder, required),
        avgCostInr: n(t.avgCostInr),
        standardCostInr: n(t.standardCostInr),
        sellingPriceInr: n(t.sellingPriceInr),
        shelfLifeDays: t.shelfLifeDays,
        giIndication: t.giIndication,
        qualitySpec: t.qualitySpec,
        agmarknetCommodity: t.agmarknetCommodity,
        agmarknetVariety: t.agmarknetVariety,
        isActive: t.isActive,
        product: t.product,
        latestPrice: prices.get(t.id) ?? null,
        lastMovementAt: lastMoveMap.get(t.id)?.toISOString() ?? null,
      };
    });
    if (q.belowReorder) items = items.filter((i) => i.health !== 'OK');

    return {
      items,
      summary: {
        typeCount: items.length,
        stockValueInr: Math.round(items.reduce((s, i) => s + i.currentStock * (i.avgCostInr ?? i.standardCostInr ?? 0), 0)),
        shortfallTypes: items.filter((i) => i.shortfall > 0).length,
        outOfStock: items.filter((i) => i.health === 'OUT').length,
        critical: items.filter((i) => i.health === 'CRITICAL').length,
      },
    };
  }

  async createType(dto: CreateResourceTypeDto, actor: AuthUser) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new BadRequestException('The selected product does not exist');
    return this.prisma.$transaction(async (tx) => {
      const code = await this.codes.resourceType(product.slug.replace(/-/g, ''), tx);
      const type = await tx.resourceType.create({ data: { ...dto, code } });
      await this.activity.log({ actorId: actor.id, entity: 'RESOURCE', entityId: type.id, action: 'CREATED', summary: `Added resource type ${code}: ${type.name}` }, tx);
      return type;
    });
  }

  async updateType(id: string, dto: UpdateResourceTypeDto, actor: AuthUser) {
    const type = await this.prisma.resourceType.update({ where: { id }, data: dto });
    await this.activity.log({ actorId: actor.id, entity: 'RESOURCE', entityId: id, action: 'UPDATED', summary: `Updated ${type.code}` });
    return type;
  }

  // ---------------- Stock ledger ----------------
  async createMovement(dto: CreateStockMovementDto, actor: AuthUser) {
    const direction = STOCK_DIRECTION[dto.type];
    return this.prisma.$transaction(async (tx) => {
      // Lock the row so concurrent movements can't produce a wrong balance.
      const locked = await tx.$queryRaw<{ id: string; currentStock: number; avgCostInr: number | null; code: string; name: string; unit: string }[]>`
        SELECT id, "currentStock"::float AS "currentStock", "avgCostInr"::float AS "avgCostInr", code, name, unit::text AS unit
        FROM resource_types WHERE id = ${dto.resourceTypeId} FOR UPDATE`;
      const type = locked[0];
      if (!type) throw new NotFoundException('Resource type not found');

      const signed = direction * dto.quantity;
      const balance = Math.round((type.currentStock + signed) * 1000) / 1000;
      if (balance < 0) {
        throw new BadRequestException(`Only ${type.currentStock} ${humanize(type.unit)} of ${type.name} in stock`);
      }

      let avgCost = type.avgCostInr;
      if (direction === 1 && dto.unitCostInr !== undefined) {
        avgCost = type.currentStock > 0 && avgCost !== null
          ? (type.currentStock * avgCost + dto.quantity * dto.unitCostInr) / (type.currentStock + dto.quantity)
          : dto.unitCostInr;
      }

      await tx.resourceType.update({
        where: { id: type.id },
        data: { currentStock: balance, ...(avgCost !== null && { avgCostInr: Math.round(avgCost * 100) / 100 }) },
      });

      if (dto.storeId) {
        const existingStoreBal = await tx.stockBalance.findUnique({
          where: { resourceTypeId_storeId: { resourceTypeId: type.id, storeId: dto.storeId } },
        });
        const nextStoreQty = Math.round((Number(existingStoreBal?.quantity ?? 0) + signed) * 1000) / 1000;
        if (nextStoreQty < 0) {
          throw new BadRequestException(`Only ${Number(existingStoreBal?.quantity ?? 0)} ${humanize(type.unit)} of ${type.name} in this location`);
        }
        await tx.stockBalance.upsert({
          where: { resourceTypeId_storeId: { resourceTypeId: type.id, storeId: dto.storeId } },
          create: { resourceTypeId: type.id, storeId: dto.storeId, quantity: nextStoreQty },
          update: { quantity: nextStoreQty },
        });
      }

      if (dto.batchCode && direction === 1) {
        await tx.batch.upsert({
          where: { batchCode: dto.batchCode },
          create: {
            batchCode: dto.batchCode,
            stage: dto.type === 'PROCESSING_OUTPUT' ? 'MILLED_LOT' : 'RAW_LOT',
            resourceTypeId: type.id,
            storeId: dto.storeId,
            farmerId: dto.sourceFarmerId,
            fpoId: dto.sourceFpoId,
            quantityKg: dto.quantity,
            millingDate: dto.millingDate,
            unitCostInr: dto.unitCostInr,
          },
          update: {
            ...(dto.millingDate && { millingDate: dto.millingDate }),
            ...(dto.storeId && { storeId: dto.storeId }),
          },
        });
      }

      const movement = await tx.stockMovement.create({
        data: {
          ...dto,
          occurredAt: dto.occurredAt ?? new Date(),
          signedQuantity: signed,
          balanceAfter: balance,
          recordedById: actor.id,
        },
      });
      await this.activity.log(
        { actorId: actor.id, entity: 'RESOURCE', entityId: type.id, action: 'STOCK_MOVED', summary: `${humanize(dto.type)}: ${dto.quantity} ${humanize(type.unit)} ${type.name} (balance ${balance})` },
        tx,
      );
      return movement;
    });
  }

  async listStoreBalances(): Promise<StockBalanceItem[]> {
    const rows = await this.prisma.stockBalance.findMany({
      where: { quantity: { gt: 0 } },
      include: {
        resourceType: { select: { id: true, code: true, name: true, unit: true } },
        store: { select: { id: true, name: true, city: true } },
      },
      orderBy: [{ store: { name: 'asc' } }, { resourceType: { name: 'asc' } }],
    });
    return rows.map((r) => ({
      id: r.id,
      resourceTypeId: r.resourceTypeId,
      resourceTypeCode: r.resourceType.code,
      resourceTypeName: r.resourceType.name,
      unit: r.resourceType.unit,
      storeId: r.storeId,
      storeName: r.store.name,
      storeCity: r.store.city,
      quantity: Number(r.quantity),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  /** Atomic paired transfer between two Agahani stores / milling units / warehouses. */
  async transferStock(dto: StoreTransferDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const [lockedRt, fromStore, toStore] = await Promise.all([
        tx.$queryRaw<{ id: string; name: string; unit: string; currentStock: number }[]>`
          SELECT id, name, unit::text AS unit, "currentStock"::float AS "currentStock"
          FROM resource_types WHERE id = ${dto.resourceTypeId} FOR UPDATE`,
        tx.store.findFirst({ where: { id: dto.fromStoreId, deletedAt: null } }),
        tx.store.findFirst({ where: { id: dto.toStoreId, deletedAt: null } }),
      ]);
      const rt = lockedRt[0];
      if (!rt) throw new NotFoundException('Resource type not found');
      if (!fromStore || !toStore) throw new BadRequestException('Select valid source and destination stores');

      const lockedSrc = await tx.$queryRaw<{ id: string; quantity: number }[]>`
        SELECT id, quantity::float AS quantity
        FROM stock_balances
        WHERE "resourceTypeId" = ${dto.resourceTypeId} AND "storeId" = ${dto.fromStoreId}
        FOR UPDATE`;
      const currentSrc = lockedSrc[0]?.quantity ?? 0;
      if (currentSrc < dto.quantity) {
        throw new BadRequestException(`${fromStore.name} has only ${currentSrc} ${humanize(rt.unit)} available`);
      }

      const nextSrc = Math.round((currentSrc - dto.quantity) * 1000) / 1000;
      await tx.stockBalance.update({
        where: { resourceTypeId_storeId: { resourceTypeId: dto.resourceTypeId, storeId: dto.fromStoreId } },
        data: { quantity: nextSrc },
      });

      await tx.stockBalance.upsert({
        where: { resourceTypeId_storeId: { resourceTypeId: dto.resourceTypeId, storeId: dto.toStoreId } },
        create: { resourceTypeId: dto.resourceTypeId, storeId: dto.toStoreId, quantity: dto.quantity },
        update: { quantity: { increment: dto.quantity } },
      });

      const globalBalance = rt.currentStock;
      const ref = `TRF-${Date.now().toString(36).toUpperCase()}`;
      await tx.stockMovement.createMany({
        data: [
          {
            resourceTypeId: dto.resourceTypeId,
            type: 'ADJUSTMENT_OUT',
            quantity: dto.quantity,
            signedQuantity: -dto.quantity,
            balanceAfter: Math.max(0, globalBalance - dto.quantity),
            storeId: dto.fromStoreId,
            batchCode: dto.batchCode,
            reference: ref,
            notes: `Transfer to ${toStore.name}${dto.notes ? `: ${dto.notes}` : ''}`,
            recordedById: actor.id,
          },
          {
            resourceTypeId: dto.resourceTypeId,
            type: 'ADJUSTMENT_IN',
            quantity: dto.quantity,
            signedQuantity: dto.quantity,
            balanceAfter: globalBalance,
            storeId: dto.toStoreId,
            batchCode: dto.batchCode,
            reference: ref,
            notes: `Transfer from ${fromStore.name}${dto.notes ? `: ${dto.notes}` : ''}`,
            recordedById: actor.id,
          },
        ],
      });

      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'RESOURCE',
          entityId: rt.id,
          action: 'STOCK_MOVED',
          summary: `Transferred ${dto.quantity} ${humanize(rt.unit)} of ${rt.name} from ${fromStore.name} to ${toStore.name}`,
          meta: { ref, fromStoreId: fromStore.id, toStoreId: toStore.id, batchCode: dto.batchCode },
        },
        tx,
      );

      return { ok: true, reference: ref };
    });
  }

  /** Batch genealogy & recall lookup across farmer/FPO raw lots, milling batches, lab reports, and destination stores. */
  async traceBatch(batchCode: string): Promise<BatchGenealogyResult> {
    const batch = await this.prisma.batch.findFirst({
      where: { batchCode: { equals: batchCode.trim(), mode: 'insensitive' } },
      include: {
        resourceType: { select: { id: true, code: true, name: true } },
        store: { select: { id: true, name: true } },
        fpo: { select: { id: true, name: true } },
        parentBatch: {
          include: {
            resourceType: { select: { id: true, code: true, name: true } },
            store: { select: { id: true, name: true } },
            fpo: { select: { id: true, name: true } },
          },
        },
        childBatches: {
          include: {
            resourceType: { select: { id: true, code: true, name: true } },
            store: { select: { id: true, name: true } },
            fpo: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!batch) throw new NotFoundException(`Batch ${batchCode} not found`);

    const [lab, moves] = await Promise.all([
      this.prisma.labReport.findFirst({ where: { batchCode: { equals: batch.batchCode, mode: 'insensitive' } } }),
      this.prisma.stockMovement.findMany({
        where: { batchCode: batch.batchCode, storeId: { not: null } },
        include: { store: { select: { id: true, name: true } } },
        orderBy: { occurredAt: 'desc' },
      }),
    ]);

    const toNode = (b: {
      id: string;
      batchCode: string;
      stage: 'RAW_LOT' | 'MILLED_LOT' | 'PACKED_LOT';
      resourceType: { id: string; code: string; name: string };
      store: { id: string; name: string } | null;
      fpo: { id: string; name: string } | null;
      quantityKg: Prisma.Decimal;
      millingDate: Date | null;
      millingYieldPct: Prisma.Decimal | null;
      unitCostInr: Prisma.Decimal | null;
      giEligible: boolean;
      createdAt: Date;
    }) => ({
      id: b.id,
      batchCode: b.batchCode,
      stage: b.stage,
      resourceType: b.resourceType,
      store: b.store,
      fpo: b.fpo,
      quantityKg: Number(b.quantityKg),
      millingDate: b.millingDate?.toISOString().slice(0, 10) ?? null,
      millingYieldPct: b.millingYieldPct ? Number(b.millingYieldPct) : null,
      unitCostInr: b.unitCostInr ? Number(b.unitCostInr) : null,
      giEligible: b.giEligible,
      createdAt: b.createdAt.toISOString(),
    });

    return {
      batch: toNode(batch),
      upstream: batch.parentBatch ? [toNode(batch.parentBatch)] : [],
      downstream: batch.childBatches.map(toNode),
      labReport: lab
        ? {
            id: lab.id,
            batchCode: lab.batchCode,
            productSlug: lab.productSlug,
            productName: lab.productSlug,
            productNameHi: lab.productSlug,
            packSizeLabel: lab.packSizeLabel,
            millingDate: lab.millingDate.toISOString().slice(0, 10),
            sourcingDistrict: lab.sourcingDistrict,
            sourcingFpo: lab.sourcingFpo,
            labName: lab.labName,
            nablCertNo: lab.nablCertNo,
            nablScopeUrl: lab.nablScopeUrl,
            reportNumber: lab.reportNumber,
            sampleDrawnOn: lab.sampleDrawnOn.toISOString().slice(0, 10),
            reportIssuedOn: lab.reportIssuedOn.toISOString().slice(0, 10),
            results: (Array.isArray(lab.results) ? lab.results : []) as unknown as NonNullable<BatchGenealogyResult['labReport']>['results'],
            summaryEn: lab.summaryEn,
            summaryHi: lab.summaryHi,
            pdfUrl: lab.pdfUrl,
            status: lab.status === 'HELD_BACK' ? 'HELD_BACK' : 'PUBLISHED',
            heldBackReason: lab.heldBackReason,
            heldBackAction: lab.heldBackAction,
          }
        : null,
      storesSupplied: moves
        .filter((m) => m.store)
        .map((m) => ({
          storeId: m.store!.id,
          storeName: m.store!.name,
          quantity: Number(m.quantity),
          occurredAt: m.occurredAt.toISOString(),
        })),
    };
  }

  async listMovements(q: StockMovementQueryDto) {
    const where: Prisma.StockMovementWhereInput = {
      resourceTypeId: q.resourceTypeId,
      type: q.type,
      storeId: q.storeId,
      ...((q.from || q.to) && { occurredAt: { gte: q.from, lte: q.to } }),
      ...(q.search && {
        OR: [
          { batchCode: { contains: q.search, mode: 'insensitive' } },
          { reference: { contains: q.search, mode: 'insensitive' } },
          { resourceType: { name: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          resourceType: { select: { id: true, code: true, name: true, unit: true } },
          store: { select: { id: true, name: true } },
          sourceFarmer: { select: { id: true, code: true, firstName: true, lastName: true } },
          sourceFpo: { select: { id: true, name: true } },
          recordedBy: { select: { id: true, name: true } },
        },
        orderBy: { occurredAt: 'desc' },
        ...skipTake(q),
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  // ---------------- Market prices ----------------
  async createPrice(dto: CreateMarketPriceDto, actor: AuthUser) {
    const price = await this.prisma.marketPrice.create({
      data: { ...dto, recordedById: actor.id },
      include: { resourceType: { select: { code: true, name: true } } },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'PRICE',
      entityId: price.id,
      action: 'CREATED',
      summary: `${price.resourceType.code} at ${price.market}: ₹${Number(price.modalPriceInr).toLocaleString('en-IN')}/qtl`,
    });
    return price;
  }

  async listPrices(q: MarketPriceQueryDto) {
    const where: Prisma.MarketPriceWhereInput = {
      resourceTypeId: q.resourceTypeId,
      stateCode: q.stateCode,
      source: q.source,
      ...((q.from || q.to) && { priceDate: { gte: q.from, lte: q.to } }),
      ...(q.search && { market: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.marketPrice.findMany({
        where,
        include: { resourceType: { select: { id: true, code: true, name: true, unit: true, product: { select: { name: true } } } } },
        orderBy: [{ priceDate: 'desc' }, { createdAt: 'desc' }],
        ...skipTake(q),
      }),
      this.prisma.marketPrice.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  /** One row per resource type: latest mandi price, change, our cost and a 60-day modal-price history. */
  async marketBoard(): Promise<MarketBoardRow[]> {
    const types = await this.prisma.resourceType.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, variety: true, stage: true, unit: true, packSizeKg: true, avgCostInr: true, product: { select: { name: true, sortOrder: true } } },
      orderBy: [{ product: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    const ids = types.map((t) => t.id);
    const since = new Date(Date.now() - 60 * 86_400_000);
    const [latest, history] = await Promise.all([
      latestPrices(this.prisma, ids),
      ids.length
        ? this.prisma.$queryRaw<{ resourceTypeId: string; priceDate: Date; modal: number }[]>`
            SELECT "resourceTypeId", "priceDate", AVG("modalPriceInr")::float AS modal
            FROM market_prices
            WHERE "resourceTypeId" IN (${Prisma.join(ids)}) AND "priceDate" >= ${since}
            GROUP BY 1, 2 ORDER BY 2`
        : Promise.resolve([]),
    ]);
    return types.map(({ product, packSizeKg, avgCostInr, ...t }) => ({
      resourceType: { ...t, product: { name: product.name } },
      latest: latest.get(t.id) ?? null,
      ourAvgCostPerQuintal: costPerQuintal(n(avgCostInr), t.unit, n(packSizeKg)),
      history: history
        .filter((h) => h.resourceTypeId === t.id)
        .map((h) => ({ priceDate: h.priceDate.toISOString().slice(0, 10), modalPriceInr: Math.round(h.modal) })),
    }));
  }

  async priceHistory(resourceTypeId: string, days = 90) {
    return this.prisma.marketPrice.findMany({
      where: { resourceTypeId, priceDate: { gte: new Date(Date.now() - days * 86_400_000) } },
      orderBy: { priceDate: 'asc' },
      select: { id: true, market: true, stateCode: true, minPriceInr: true, maxPriceInr: true, modalPriceInr: true, priceDate: true, source: true },
    });
  }
}
