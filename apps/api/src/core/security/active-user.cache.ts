import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from './decorators/current-user.decorator';

/** How stale a role or deactivation may be on an instance that didn't make the change. */
const TTL_MS = 10_000;
const MAX_ENTRIES = 5_000;

/**
 * The current role and active flag of each signed-in user, read from the database rather than the
 * access token, so a deactivation or demotion applies within seconds instead of at token expiry.
 */
@Injectable()
export class ActiveUserCache {
  private readonly entries = new Map<string, { user: AuthUser | null; at: number }>();

  constructor(private readonly prisma: PrismaService) {}

  /** The user if it exists and is active, otherwise null. */
  async get(id: string): Promise<AuthUser | null> {
    const hit = this.entries.get(id);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.user;
    const row = await this.prisma.retry(() =>
      this.prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true, name: true, email: true, isActive: true },
      }),
    );
    const user = row?.isActive
      ? { id: row.id, role: row.role, name: row.name, email: row.email }
      : null;
    if (this.entries.size >= MAX_ENTRIES) this.entries.clear();
    this.entries.set(id, { user, at: Date.now() });
    return user;
  }

  /** Call after changing a user's role or active flag. */
  invalidate(id: string) {
    this.entries.delete(id);
  }
}
