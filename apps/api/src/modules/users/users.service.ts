import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';
import { ActiveSessionCache } from '../../core/security/active-session.cache';
import { ActivityService } from '../activity/activity.service';
import { TokenService } from '../auth/token.service';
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
    private readonly activeSessions: ActiveSessionCache,
    private readonly tokens: TokenService,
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
    this.activeSessions.forgetUser(id);
    // The email and phone are what people sign in with. Changing one, say after a phone is lost, also
    // ends the sessions opened with the old one. People changing their own stay signed in here.
    if (dto.isActive === false || user.email !== existing.email || user.phone !== existing.phone)
      await this.tokens.revokeSessions(id, {
        except: id === actor.id ? actor.sessionId : undefined,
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
