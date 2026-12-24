import { BadRequestException } from '@nestjs/common';
import type { Role } from '@agahani/shared';
import type { PrismaService } from '../../core/database/prisma.service';

/** Roles that can own a request or lead. VIEWER is read-only, so it is never an assignee. */
export const ASSIGNABLE_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'FIELD_OFFICER'];

/** Returns the assignee's name, or throws 400 for an unknown, inactive or read-only user. */
export async function assertAssignable(prisma: PrismaService, userId: string): Promise<string> {
  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true, role: { in: ASSIGNABLE_ROLES } },
    select: { name: true },
  });
  if (!user) throw new BadRequestException('Choose an active team member who can take on work');
  return user.name;
}
