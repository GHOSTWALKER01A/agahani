import type { Logger } from '@nestjs/common';
import type { PrismaService } from './prisma.service';

const activeLocalLocks = new Set<string>();

/**
 * Coordinates scheduled jobs using an in-process mutex plus PostgreSQL session advisory locks.
 * When running through PgBouncer transaction pooling (e.g. Supabase port 6543), advisory unlocks may
 * hit a different backend connection, so the in-process lock prevents local overlaps on the same instance.
 */
export async function withAdvisoryLock(
  prisma: PrismaService,
  lockName: string,
  logger: Logger,
  fn: () => Promise<void>,
): Promise<boolean> {
  if (activeLocalLocks.has(lockName)) {
    logger.debug(`Skipped job "${lockName}" — active local lock held`);
    return false;
  }

  const rows = await prisma.$queryRaw<{ locked: boolean }[]>`
    SELECT pg_try_advisory_lock(hashtext(${lockName})) AS locked
  `;
  const acquired = Boolean(rows[0]?.locked);
  if (!acquired) {
    logger.debug(`Skipped job "${lockName}" — another instance holds the advisory lock`);
    return false;
  }

  activeLocalLocks.add(lockName);
  try {
    await fn();
    return true;
  } finally {
    activeLocalLocks.delete(lockName);
    await prisma.$queryRaw`SELECT pg_advisory_unlock(hashtext(${lockName}))`.catch(() => undefined);
  }
}
