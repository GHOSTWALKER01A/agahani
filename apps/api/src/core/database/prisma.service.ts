import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

export type Tx = Prisma.TransactionClient;

const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1008', 'P1017', 'P2024']);

/** Identifies transient PostgreSQL socket resets / pool timeouts (e.g. Windows 10054 / Supabase idle drop). */
export function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === 'string' && TRANSIENT_PRISMA_CODES.has(code)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('10054') ||
    msg.includes('ConnectionReset') ||
    msg.includes('ECONNRESET') ||
    msg.includes('forcibly closed') ||
    msg.includes('Server has closed the connection') ||
    msg.includes('Timed out fetching a new connection from the connection pool')
  );
}

/**
 * Normalizes Postgres connection strings for Supabase reliability:
 * - Enforces `sslmode=require` on remote Supabase hosts so TLS negotiation doesn't drop sockets.
 * - Caps `connection_limit` safely (`5`) and sets `pool_timeout=30` & `connect_timeout=15` to stop `P2024` storms.
 * - Configures `pgbouncer=true` & `statement_cache_size=0` automatically when using Supabase Supavisor port 6543.
 */
export function buildResilientDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl || !rawUrl.trim()) return rawUrl;
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const isSupabase = host.endsWith('.supabase.co') || host.endsWith('.supabase.com');

    if (isSupabase && !u.searchParams.has('sslmode')) {
      u.searchParams.set('sslmode', 'require');
    }
    if (isSupabase && u.port === '6543') {
      if (!u.searchParams.has('pgbouncer')) u.searchParams.set('pgbouncer', 'true');
      if (!u.searchParams.has('statement_cache_size'))
        u.searchParams.set('statement_cache_size', '0');
    }
    if (!isLocal) {
      if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', '5');
      if (!u.searchParams.has('pool_timeout')) u.searchParams.set('pool_timeout', '30');
      if (!u.searchParams.has('connect_timeout')) u.searchParams.set('connect_timeout', '15');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const datasourceUrl = buildResilientDatabaseUrl(process.env.DATABASE_URL);
    super({
      ...(datasourceUrl ? { datasourceUrl } : {}),
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.retry(() => this.$connect(), 3, 400);
    this.logger.log('Connected to PostgreSQL');

    // Periodic lightweight ping prevents Supabase/NAT firewalls from dropping idle TCP sockets (Windows 10054)
    this.keepaliveTimer = setInterval(() => {
      void this.$queryRaw`SELECT 1`.catch(async (err) => {
        if (isTransientDbError(err)) {
          this.logger.warn('PostgreSQL keepalive detected dropped socket; reconnecting pool');
          await this.$disconnect().catch(() => undefined);
          await this.$connect().catch(() => undefined);
        }
      });
    }, 180_000);
    this.keepaliveTimer.unref();
  }

  async onModuleDestroy() {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    await this.$disconnect();
  }

  /** Retries idempotent database operations if Supabase resets a pooled connection (`10054` / `P1017` / `P2024`). */
  async retry<T>(op: () => Promise<T>, attempts = 3, delayMs = 150): Promise<T> {
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await op();
      } catch (err) {
        lastErr = err;
        if (!isTransientDbError(err) || i === attempts - 1) throw err;
        await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
      }
    }
    throw lastErr;
  }
}
