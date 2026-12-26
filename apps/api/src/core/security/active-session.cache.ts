import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from './decorators/current-user.decorator';

/** How stale a sign-out, role or deactivation may be on an instance that didn't make the change. */
const TTL_MS = 10_000;
const MAX_ENTRIES = 5_000;

/**
 * The person behind each live session, read from the database rather than the access token, so a
 * sign-out, deactivation or demotion applies within seconds instead of at token expiry.
 */
@Injectable()
export class ActiveSessionCache {
  private readonly entries = new Map<
    string,
    { userId: string; user: AuthUser | null; at: number }
  >();

  constructor(private readonly prisma: PrismaService) {}

  /** The user, if this session of theirs is still open and they are active; otherwise null. */
  async get(sessionId: string, userId: string): Promise<AuthUser | null> {
    const hit = this.entries.get(sessionId);
    if (hit && hit.userId === userId && Date.now() - hit.at < TTL_MS) return hit.user;
    const at = Date.now();
    const session = await this.prisma.retry(() =>
      this.prisma.session.findFirst({
        where: {
          familyId: sessionId,
          userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { isActive: true },
        },
        select: { user: { select: { id: true, role: true, name: true, email: true } } },
      }),
    );
    const user = session ? { ...session.user, sessionId } : null;
    if (this.entries.size >= MAX_ENTRIES) this.entries.clear();
    this.entries.set(sessionId, { userId, user, at });
    return user;
  }

  /** Call after ending any of a user's sessions, or changing their role or active flag. */
  forgetUser(userId: string) {
    for (const [sessionId, entry] of this.entries)
      if (entry.userId === userId) this.entries.delete(sessionId);
  }
}
