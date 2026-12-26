import type { Tx } from './prisma.service';

/**
 * Waits for the lock on `key`, then holds it until this transaction ends. PostgreSQL releases it with
 * the transaction, so unlike a session-level advisory lock it is safe through a connection pool.
 */
export async function lockForTransaction(tx: Tx, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
