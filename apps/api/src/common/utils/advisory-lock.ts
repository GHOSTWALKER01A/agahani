import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Coordinates scheduled jobs across multiple API instances using PostgreSQL session advisory locks.
 * Only one instance acquires the lock for a given job name; peers skip cleanly without double-running.
 */
export async function withAdvisoryLock(
  prisma: PrismaService,
  lockName: string,
  logger: Logger,
  fn: () => Promise<void>,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ locked: boolean }[]>`
    SELECT pg_try_advisory_lock(hashtext(${lockName})) AS locked
  `;
  const acquired = Boolean(rows[0]?.locked);
  if (!acquired) {
    logger.debug(`Skipped job "${lockName}" — another instance holds the advisory lock`);
    return false;
  }

  try {
    await fn();
    return true;
  } finally {
    await prisma.$queryRaw`SELECT pg_advisory_unlock(hashtext(${lockName}))`.catch(() => undefined);
  }
}
