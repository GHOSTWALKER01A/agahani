import { randomUUID } from 'node:crypto';
import type { Logger } from '@nestjs/common';
import type { PrismaService } from './prisma.service';

/** Well under the 5-minute lease below, so a slow query or two does not lose the lock. */
const RENEW_EVERY_MS = 60_000;

/**
 * Runs `fn` unless the same job is already running, here or in another API process.
 * Returns false if it was skipped.
 *
 * The lock is a row with an expiry time, not a PostgreSQL advisory lock: those belong to one database
 * connection, and through a connection pool the unlock can reach a different one, which leaves the job
 * locked until the API restarts. If the API dies while holding a lock, the lock expires after 5 minutes.
 */
export async function withJobLock(
  prisma: PrismaService,
  name: string,
  logger: Logger,
  fn: () => Promise<void>,
): Promise<boolean> {
  const holder = randomUUID();
  const claimed = await prisma.$executeRaw`
    INSERT INTO "job_locks" ("name", "holder", "expiresAt")
    VALUES (${name}, ${holder}, now() + interval '5 minutes')
    ON CONFLICT ("name") DO UPDATE
      SET "holder" = EXCLUDED."holder", "expiresAt" = EXCLUDED."expiresAt"
      WHERE "job_locks"."expiresAt" < now()
  `;
  if (claimed === 0) {
    logger.debug(`Skipped job "${name}": it is already running`);
    return false;
  }

  const renewal = setInterval(() => {
    prisma.$executeRaw`
      UPDATE "job_locks" SET "expiresAt" = now() + interval '5 minutes'
      WHERE "name" = ${name} AND "holder" = ${holder}
    `.catch((err: Error) => logger.warn(`Could not renew job lock "${name}": ${err.message}`));
  }, RENEW_EVERY_MS);
  renewal.unref();

  try {
    await fn();
    return true;
  } finally {
    clearInterval(renewal);
    await prisma.$executeRaw`
      DELETE FROM "job_locks" WHERE "name" = ${name} AND "holder" = ${holder}
    `.catch((err: Error) => logger.warn(`Could not release job lock "${name}": ${err.message}`));
  }
}
