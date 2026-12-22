import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type { CreateCollectionPointDto, CreateMandiDto, RegionQueryDto } from './geography.dto';

/** Manages LGD administrative region hierarchy, APMC mandis, and FPO collection points. */
@Injectable()
export class GeographyRegionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async listRegions(q: RegionQueryDto) {
    return this.prisma.region.findMany({
      where: {
        ...(q.level && { level: q.level }),
        ...(q.stateCode && { stateCode: q.stateCode }),
        ...(q.parentId && { parentId: q.parentId }),
        ...(q.search && { name: { contains: q.search.trim(), mode: 'insensitive' } }),
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }],
      take: 300,
    });
  }

  /** Matches free-text block names on Farmer & FPO rows to seeded LGD Region blocks. */
  async migrateLgdLinks(actor: AuthUser) {
    const blocks = await this.prisma.region.findMany({ where: { level: 'BLOCK' } });
    const byKey = new Map(
      blocks.map((b) => [`${b.stateCode.trim()}:${b.name.trim().toLowerCase()}`, b.id]),
    );
    const [farmers, fpos] = await Promise.all([
      this.prisma.farmer.findMany({
        where: { deletedAt: null, blockId: null },
        select: { id: true, stateCode: true, block: true },
      }),
      this.prisma.fpo.findMany({
        where: { deletedAt: null, blockId: null },
        select: { id: true, stateCode: true, block: true },
      }),
    ]);

    let matchedFarmers = 0;
    let unmatchedFarmers = 0;
    for (const f of farmers) {
      const id = byKey.get(`${f.stateCode.trim()}:${f.block.trim().toLowerCase()}`);
      if (id) {
        await this.prisma.farmer.update({ where: { id: f.id }, data: { blockId: id } });
        matchedFarmers++;
      } else {
        unmatchedFarmers++;
      }
    }

    let matchedFpos = 0;
    for (const f of fpos) {
      const id = byKey.get(`${f.stateCode.trim()}:${f.block.trim().toLowerCase()}`);
      if (id) {
        await this.prisma.fpo.update({ where: { id: f.id }, data: { blockId: id } });
        matchedFpos++;
      }
    }

    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: actor.id,
      action: 'UPDATED',
      summary: `LGD migration matched ${matchedFarmers} farmer(s) & ${matchedFpos} FPO(s); ${unmatchedFarmers} farmer(s) queued for review`,
    });

    return { matchedFarmers, unmatchedFarmers, matchedFpos };
  }

  async listMandis() {
    return this.prisma.mandi.findMany({ orderBy: [{ stateCode: 'asc' }, { name: 'asc' }] });
  }

  async createMandi(dto: CreateMandiDto, actor: AuthUser) {
    const mandi = await this.prisma.mandi.create({ data: dto });
    await this.activity.log({
      actorId: actor.id,
      entity: 'PRICE',
      entityId: mandi.id,
      action: 'CREATED',
      summary: `Added mandi ${mandi.name}`,
    });
    return mandi;
  }

  async listCollectionPoints() {
    return this.prisma.collectionPoint.findMany({
      include: { fpo: { select: { id: true, name: true } } },
      orderBy: [{ stateCode: 'asc' }, { name: 'asc' }],
    });
  }

  async createCollectionPoint(dto: CreateCollectionPointDto, actor: AuthUser) {
    const cp = await this.prisma.collectionPoint.create({
      data: dto,
      include: { fpo: { select: { id: true, name: true } } },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: cp.id,
      action: 'CREATED',
      summary: `Added collection point ${cp.name}`,
    });
    return cp;
  }
}
