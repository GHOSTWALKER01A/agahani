import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { humanize } from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { CodeService } from '../../core/utils/code.service';
import { orderBy, paginate, skipTake } from '../../core/http/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type { CreateStoreDto, StoreQueryDto, UpdateStoreDto } from './stores.dto';

const SORTABLE = ['createdAt', 'name', 'city', 'openedOn', 'status'] as const;

@Injectable()
export class StoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  async create(dto: CreateStoreDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const code = await this.codes.store(dto.stateCode, tx);
      const store = await tx.store.create({ data: { ...dto, code } });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'STORE',
          entityId: store.id,
          action: 'CREATED',
          summary: `Added ${humanize(store.type).toLowerCase()} ${store.name}, ${store.city}`,
        },
        tx,
      );
      return store;
    });
  }

  async findAll(q: StoreQueryDto) {
    const where: Prisma.StoreWhereInput = {
      deletedAt: null,
      status: q.status,
      type: q.type,
      stateCode: q.stateCode,
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { city: { contains: q.search, mode: 'insensitive' } },
          { locality: { contains: q.search, mode: 'insensitive' } },
          { code: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.store.findMany({
        where,
        orderBy: orderBy(SORTABLE, q.sortBy, q.sortOrder),
        ...skipTake(q),
      }),
      this.prisma.store.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async findOne(id: string) {
    const store = await this.prisma.store.findFirst({ where: { id, deletedAt: null } });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  async update(id: string, dto: UpdateStoreDto, actor: AuthUser) {
    const existing = await this.findOne(id);
    const store = await this.prisma.store.update({ where: { id }, data: dto });
    const statusChanged = dto.status && dto.status !== existing.status;
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: id,
      action: statusChanged ? 'STATUS_CHANGED' : 'UPDATED',
      summary: statusChanged
        ? `${store.name} is now ${humanize(store.status).toLowerCase()}`
        : `Updated ${store.name}`,
    });
    return store;
  }

  async remove(id: string, actor: AuthUser) {
    const store = await this.findOne(id);
    await this.prisma.store.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'CLOSED' },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'STORE',
      entityId: id,
      action: 'DELETED',
      summary: `Archived ${store.name}`,
    });
    return { ok: true };
  }
}
