/**
 * Needs a migrated PostgreSQL whose name contains "test", because it writes rows:
 *   DATABASE_URL=postgresql://…/agahani_test pnpm --filter @agahani/api test:db
 */
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../src/core/config/env';
import { withJobLock } from '../../src/core/database/job-lock';
import { PrismaService } from '../../src/core/database/prisma.service';
import type { AuthUser } from '../../src/core/security/decorators/current-user.decorator';
import type { CodeService } from '../../src/core/utils/code.service';
import type { AiService } from '../../src/integrations/anthropic/ai.service';
import type { SmsService } from '../../src/integrations/messaging/sms.service';
import type { WhatsappService } from '../../src/integrations/messaging/whatsapp.service';
import type { ActivityService } from '../../src/modules/activity/activity.service';
import { BroadcastsService } from '../../src/modules/broadcasts/broadcasts.service';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/unset');
if (!url.pathname.includes('test')) {
  throw new Error('Refusing to run: DATABASE_URL must name a database that contains "test"');
}
// Several connections, as in production. The old advisory lock leaked only with more than one.
url.searchParams.set('connection_limit', '5');
process.env.DATABASE_URL = url.toString();
Logger.overrideLogger(false);

const NOON_IST = new Date('2026-12-24T06:30:00Z');
const logger = new Logger('test');
let prisma: PrismaService;
let admin: AuthUser;

before(async () => {
  prisma = new PrismaService();
  await prisma.$connect();
  const user = await prisma.user.upsert({
    where: { email: 'jobs-test@example.com' },
    create: { email: 'jobs-test@example.com', name: 'Jobs Test', role: 'ADMIN' },
    update: {},
  });
  admin = { id: user.id, role: 'ADMIN', name: user.name, email: user.email, sessionId: 'jobs' };
});

after(async () => {
  await prisma.broadcast.deleteMany({ where: { code: { startsWith: 'JOBS-TEST' } } });
  await prisma.farmer.deleteMany({ where: { code: { startsWith: 'JOBS-TEST' } } });
  await prisma.user.delete({ where: { id: admin.id } });
  await prisma.$disconnect();
});

describe('withJobLock', () => {
  beforeEach(() => prisma.jobLock.deleteMany());

  it('runs every time when the pool has several busy connections', async () => {
    let runs = 0;
    for (let i = 0; i < 40; i++) {
      await withJobLock(prisma, 'pool', logger, async () => {
        runs++;
        await Promise.all(Array.from({ length: 8 }, () => prisma.$queryRaw`SELECT 1`));
      });
    }
    assert.equal(runs, 40);
    assert.equal(await prisma.jobLock.count(), 0);
  });

  it('skips a job that is already running and releases it after an error', async () => {
    await withJobLock(prisma, 'busy', logger, async () => {
      assert.equal(await withJobLock(prisma, 'busy', logger, async () => assert.fail()), false);
    });
    await assert.rejects(
      withJobLock(prisma, 'busy', logger, () => Promise.reject(new Error('job failed'))),
      /job failed/,
    );
    assert.equal(await withJobLock(prisma, 'busy', logger, async () => undefined), true);
  });

  it('takes over a lock whose holder died', async () => {
    const lock = (expiresAt: Date) =>
      prisma.jobLock.upsert({
        where: { name: 'dead' },
        create: { name: 'dead', holder: 'gone', expiresAt },
        update: { expiresAt },
      });
    await lock(new Date(Date.now() + 60_000));
    assert.equal(await withJobLock(prisma, 'dead', logger, async () => undefined), false);
    await lock(new Date(Date.now() - 60_000));
    assert.equal(await withJobLock(prisma, 'dead', logger, async () => undefined), true);
  });
});

describe('broadcasts across a restart', () => {
  const inbox: string[] = [];
  let onMessage: (count: number) => Promise<void> = async () => undefined;

  /** One API process. Only the parts that sending uses are real. */
  const startProcess = () =>
    new BroadcastsService(
      prisma,
      {} as CodeService,
      { log: async () => undefined } as unknown as ActivityService,
      {} as AiService,
      { get: () => undefined } as unknown as ConfigService<Env, true>,
      {} as WhatsappService,
      {
        send: async (phone: string) => {
          inbox.push(phone);
          await onMessage(inbox.length);
          return { messageId: `m-${inbox.length}`, simulated: false };
        },
      } as unknown as SmsService,
    );

  const seed = async (code: string, data: { status: 'DRAFT' | 'SENDING'; startedAt?: Date }) => {
    const phones = ['9000000001', '9000000002', '9000000003'];
    const farmers = await Promise.all(
      phones.map((phone, i) =>
        prisma.farmer.upsert({
          where: { code: `JOBS-TEST-F${i}` },
          create: {
            code: `JOBS-TEST-F${i}`,
            firstName: `Farmer ${i}`,
            phone,
            village: 'Test',
            block: 'Test',
            district: 'Test',
            stateCode: 'BR',
            gender: 'FEMALE',
            totalLandAcres: 1,
            landholdingClass: 'MARGINAL',
            landOwnership: 'OWNED',
          },
          update: {},
        }),
      ),
    );
    return prisma.broadcast.create({
      data: {
        code,
        title: code,
        filters: {},
        channel: 'SMS',
        totalRecipients: 3,
        // Drafted long before it is sent: only startedAt decides whether it is resumed.
        createdAt: new Date(NOON_IST.getTime() - 7 * 86_400_000),
        ...data,
        ...(data.status === 'SENDING' && { approvedById: admin.id }),
        recipients: {
          create: farmers.map((f) => ({
            farmerId: f.id,
            regionKey: 'test',
            channel: 'SMS' as const,
            renderedText: 'Rate update',
            costInr: 0.22,
          })),
        },
      },
    });
  };

  before(() => mock.timers.enable({ apis: ['Date'], now: NOON_IST }));
  after(() => mock.timers.reset());
  beforeEach(async () => {
    inbox.length = 0;
    onMessage = async () => undefined;
    await prisma.jobLock.deleteMany();
    await prisma.broadcast.deleteMany({ where: { code: { startsWith: 'JOBS-TEST' } } });
  });

  it('pauses on shutdown and the next process sends the rest, once each', async () => {
    const b = await seed('JOBS-TEST-PAUSE', { status: 'DRAFT' });
    const first = startProcess();
    let stopped: Promise<void> | undefined;
    onMessage = async (count) => {
      if (count === 2) stopped = first.onModuleDestroy();
    };

    const paused = await first.approve(b.id, { confirmSend: true }, admin);
    await stopped;
    assert.equal(paused.status, 'SENDING');
    assert.equal(inbox.length, 2);

    await startProcess().runScheduledBroadcasts();
    assert.deepEqual([...inbox].sort(), ['9000000001', '9000000002', '9000000003']);
    const done = await prisma.broadcast.findUniqueOrThrow({ where: { id: b.id } });
    assert.equal(done.status, 'COMPLETED');
    assert.equal(done.sentCount, 3);
    assert.equal(Number(done.actualCostInr), 0.66);
  });

  it('finishes a broadcast after a crash, but not one with day-old prices', async () => {
    const hoursAgo = (h: number) => new Date(NOON_IST.getTime() - h * 3_600_000);
    const recent = await seed('JOBS-TEST-RECENT', { status: 'SENDING', startedAt: hoursAgo(1) });
    const old = await seed('JOBS-TEST-OLD', { status: 'SENDING', startedAt: hoursAgo(30) });
    await startProcess().runScheduledBroadcasts();
    const status = async (id: string) =>
      (await prisma.broadcast.findUniqueOrThrow({ where: { id } })).status;
    assert.equal(await status(recent.id), 'COMPLETED');
    assert.equal(await status(old.id), 'SENDING');
    assert.equal(inbox.length, 3);
  });

  it('does not send twice when it is approved again or picked up while sending', async () => {
    const b = await seed('JOBS-TEST-TWICE', { status: 'DRAFT' });
    const [api, other] = [startProcess(), startProcess()];
    onMessage = async (count) => {
      if (count !== 1) return;
      await assert.rejects(other.approve(b.id, { confirmSend: true }, admin), ConflictException);
      await other.runScheduledBroadcasts();
    };
    const sent = await api.approve(b.id, { confirmSend: true }, admin);
    assert.equal(sent.status, 'COMPLETED');
    assert.equal(inbox.length, 3);
  });
});
