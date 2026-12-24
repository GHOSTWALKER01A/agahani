import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';
import { ActiveUserCache } from '../../core/security/active-user.cache';
import { ActivityService } from '../activity/activity.service';
import { ASSIGNABLE_ROLES } from './assignable';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type { CreateUserDto, UpdateUserDto } from './users.dto';

const SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly activeUsers: ActiveUserCache,
  ) {}

  list() {
    return this.prisma.user.findMany({
      select: SELECT,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  assignable() {
    return this.prisma.user.findMany({
      where: { isActive: true, role: { in: ASSIGNABLE_ROLES } },
      select: { id: true, name: true, role: true },
      orderBy: { name: 'asc' },
    });
  }

  private guardElevation(actor: AuthUser, role?: string) {
    if ((role === 'ADMIN' || role === 'SUPER_ADMIN') && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can grant admin access');
    }
  }

  async create(dto: CreateUserDto, actor: AuthUser) {
    this.guardElevation(actor, dto.role);
    const user = await this.prisma.user.create({ data: dto, select: SELECT });
    await this.activity.log({
      actorId: actor.id,
      entity: 'USER',
      entityId: user.id,
      action: 'CREATED',
      summary: `Added ${user.name} as ${user.role.toLowerCase().replace('_', ' ')}`,
    });
    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    this.guardElevation(actor, dto.role);
    if (existing.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('Only a super admin can change a super admin');
    if (id === actor.id && dto.isActive === false)
      throw new ForbiddenException('You cannot deactivate your own account');
    const user = await this.prisma.user.update({ where: { id }, data: dto, select: SELECT });
    this.activeUsers.invalidate(id);
    if (dto.isActive === false)
      await this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await this.activity.log({
      actorId: actor.id,
      entity: 'USER',
      entityId: id,
      action: 'UPDATED',
      summary: `Updated ${user.name}`,
    });
    return user;
  }
}
