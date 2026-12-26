import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  type ArgumentsHost,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import type { Env } from '../src/core/config/env';
import type { PrismaService } from '../src/core/database/prisma.service';
import { PrismaExceptionFilter } from '../src/core/http/filters/prisma-exception.filter';
import { ZodExceptionFilter } from '../src/core/http/filters/zod-exception.filter';
import { serializeDecimals } from '../src/core/http/interceptors/decimal.interceptor';
import type { AuthUser } from '../src/core/security/decorators/current-user.decorator';
import { RolesGuard } from '../src/core/security/guards/roles.guard';
import type { CryptoService } from '../src/core/security/crypto.service';
import type { CodeService } from '../src/core/utils/code.service';
import type { AiService } from '../src/integrations/anthropic/ai.service';
import type { SmsService } from '../src/integrations/messaging/sms.service';
import type { WhatsappService } from '../src/integrations/messaging/whatsapp.service';
import type { ActivityService } from '../src/modules/activity/activity.service';
import { AssistanceService } from '../src/modules/assistance/assistance.service';
import { BroadcastsService } from '../src/modules/broadcasts/broadcasts.service';
import { FarmersService } from '../src/modules/farmers/farmers.service';
import type { ResourcesRepository } from '../src/modules/resources/resources.repository';
import { ResourcesService } from '../src/modules/resources/resources.service';

const ACTOR_ADMIN: AuthUser = {
  id: 'usr-admin-1',
  role: 'ADMIN',
  name: 'Test Admin',
  email: 'admin@agahani.in',
  sessionId: 'ses-admin-1',
};

const ACTOR_VIEWER: AuthUser = {
  id: 'usr-viewer-1',
  role: 'VIEWER',
  name: 'Test Viewer',
  email: 'viewer@agahani.in',
  sessionId: 'ses-viewer-1',
};

function makeResponseRecorder() {
  let statusCode = 200;
  let body: unknown = null;
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({
        status: (code: number) => {
          statusCode = code;
          return { json: (payload: unknown) => (body = payload) };
        },
      }),
    }),
  } as unknown as ArgumentsHost;
  return { host, getStatus: () => statusCode, getBody: () => body };
}

describe('@agahani/api guards, filters & core domain flows', () => {
  it('enforces RolesGuard for SUPER_ADMIN, allowed roles, and rejects VIEWER writers', () => {
    const mkGuard = (rolesMeta: string[] | undefined, isPublic = false) =>
      new RolesGuard({
        getAllAndOverride: (key: string) => (key === 'isPublic' ? isPublic : rolesMeta),
      } as unknown as Reflector);

    const ctx = (user?: AuthUser) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as unknown as ExecutionContext;

    assert.equal(mkGuard(['ADMIN']).canActivate(ctx(ACTOR_ADMIN)), true);
    assert.equal(
      mkGuard(['ADMIN']).canActivate(ctx({ ...ACTOR_VIEWER, role: 'SUPER_ADMIN' })),
      true,
    );
    assert.throws(
      () => mkGuard(['ADMIN', 'FIELD_OFFICER']).canActivate(ctx(ACTOR_VIEWER)),
      ForbiddenException,
    );
  });

  it('serializes nested Prisma.Decimal and bigint values cleanly', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const out = serializeDecimals({
      amount: new Prisma.Decimal('1250.75'),
      count: 42n,
      nested: [{ rate: new Prisma.Decimal('9.5') }],
      at: now,
    }) as Record<string, unknown>;

    assert.equal(out.amount, 1250.75);
    assert.equal(out.count, 42);
    assert.equal((out.nested as { rate: number }[])[0]?.rate, 9.5);
    assert.equal(out.at, now);
  });

  it('shapes Zod and Prisma exceptions cleanly for frontend field mapping', () => {
    const zodFilter = new ZodExceptionFilter();
    const parsed = z.object({ pincode: z.string().length(6) }).safeParse({ pincode: '831' });
    assert.equal(parsed.success, false);
    const rec1 = makeResponseRecorder();
    zodFilter.catch(new ZodValidationException(parsed.error), rec1.host);
    assert.equal(rec1.getStatus(), 400);
    assert.equal((rec1.getBody() as { errors: { path: string }[] }).errors[0]?.path, 'pincode');

    const prismaFilter = new PrismaExceptionFilter();
    const rec2 = makeResponseRecorder();
    prismaFilter.catch(
      new Prisma.PrismaClientKnownRequestError('Unique failed', {
        code: 'P2002',
        clientVersion: '6.0.0',
        meta: { target: ['phone'] },
      }),
      rec2.host,
    );
    assert.equal(rec2.getStatus(), 409);
    assert.match((rec2.getBody() as { message: string }).message, /phone number/i);
  });

  it('honors query filters in AssistanceService.summary()', async () => {
    const capturedWheres: unknown[] = [];
    const mockPrisma = {
      assistanceRecord: {
        aggregate: async ({ where }: { where: unknown }) => {
          capturedWheres.push(where);
          return {
            _sum: { amountInr: 1000, farmerBenefitInr: 200, amountRepaidInr: 400 },
            _count: { _all: 1 },
          };
        },
        groupBy: async () => [
          {
            type: 'PRICE_PREMIUM',
            nature: 'ECONOMIC',
            _count: { _all: 1 },
            _sum: { amountInr: 1000 },
          },
        ],
        findMany: async ({ where }: { where: unknown }) => {
          capturedWheres.push(where);
          return [
            {
              farmerId: 'f1',
              fpoId: null,
              nature: 'ECONOMIC',
              amountInr: 1000,
              deliveredOn: new Date(),
              createdAt: new Date(),
              farmer: { stateCode: 'BR' },
              fpo: null,
            },
          ];
        },
      },
    } as unknown as PrismaService;

    const svc = new AssistanceService(
      mockPrisma,
      {} as CodeService,
      { log: async () => undefined } as unknown as ActivityService,
    );

    const summary = await svc.summary({ stateCode: 'BR', nature: 'ECONOMIC' });
    assert.equal(summary.totals.farmersHelped, 1);
    assert.equal(summary.totals.fposHelped, 0);
    assert.equal(summary.byState[0]?.stateCode, 'BR');
    assert.ok(JSON.stringify(capturedWheres[0]).includes('"stateCode":"BR"'));
  });

  it('enforces daily lookup quota and returns matched farmers in FarmersService.lookupByPhone()', async () => {
    let loggedSummary = '';
    const mkFarmersSvc = (usedCount: number) =>
      new FarmersService(
        {
          activityLog: { count: async () => usedCount },
          farmer: {
            findMany: async () => [
              {
                id: 'f1',
                code: 'AGH-FR-000001',
                firstName: 'Sunita',
                lastName: 'Devi',
                phone: '9876543210',
                phoneOwner: 'SELF',
                village: 'Chinia',
                block: 'Garhwa',
                district: 'Garhwa',
                stateCode: 'JH',
                fpo: { name: 'Garhwa FPO' },
                latitude: 24.15,
                longitude: 83.8,
                _count: { parcels: 1 },
              },
            ],
          },
        } as unknown as PrismaService,
        {} as CryptoService,
        {} as CodeService,
        {
          log: async ({ summary }: { summary: string }) => {
            loggedSummary = summary;
          },
        } as unknown as ActivityService,
      );

    const ok = await mkFarmersSvc(3).lookupByPhone('+91 9876543210', ACTOR_ADMIN);
    assert.equal(ok.lookupsRemainingToday, 96);
    assert.equal(ok.matches[0]?.code, 'AGH-FR-000001');
    assert.ok(!loggedSummary.includes('987654'));

    await assert.rejects(
      () => mkFarmersSvc(100).lookupByPhone('9876543210', ACTOR_ADMIN),
      BadRequestException,
    );
  });

  it('converts QUINTAL and PACKET movement quantities into kg on Batch creation', async () => {
    const upsertedBatches: { batchCode: string; quantityKg: number }[] = [];
    const tx = {
      resourceType: { update: async () => undefined },
      stockBalance: { findUnique: async () => null, upsert: async () => undefined },
      batch: {
        upsert: async ({ create }: { create: { batchCode: string; quantityKg: number } }) => {
          upsertedBatches.push({ batchCode: create.batchCode, quantityKg: create.quantityKg });
        },
      },
      stockMovement: { create: async ({ data }: { data: Record<string, unknown> }) => data },
    };

    const runCase = async (
      unit: string,
      packSizeKg: number | null,
      quantity: number,
      batchCode: string,
    ) => {
      const svc = new ResourcesService(
        {
          $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
        } as unknown as PrismaService,
        {
          lockResourceTypeForUpdate: async () => ({
            id: 'rt1',
            currentStock: 0,
            avgCostInr: 2000,
            packSizeKg,
            code: 'RT-1',
            name: 'Item',
            unit,
          }),
        } as unknown as ResourcesRepository,
        {} as CodeService,
        { log: async () => undefined } as unknown as ActivityService,
      );
      await svc.createMovement(
        { resourceTypeId: 'rt1', type: 'INWARD_FPO', quantity, batchCode },
        ACTOR_ADMIN,
      );
    };

    await runCase('QUINTAL', null, 12, 'B-QTL');
    await runCase('PACKET', 5, 10, 'B-PKT');
    assert.equal(upsertedBatches.find((b) => b.batchCode === 'B-QTL')?.quantityKg, 1200);
    assert.equal(upsertedBatches.find((b) => b.batchCode === 'B-PKT')?.quantityKg, 50);
  });

  it('rejects unsigned or mismatched WhatsApp webhooks and supports Broadcast list search', async () => {
    const waSecret = 'super-secret-whatsapp-key';
    const rawBody = JSON.stringify({ fromPhone: '9876543210', channel: 'WHATSAPP', text: '1' });
    const capturedFindManyArgs: unknown[] = [];

    const svc = new BroadcastsService(
      {
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
        broadcast: {
          findMany: async (args: unknown) => {
            capturedFindManyArgs.push(args);
            return [];
          },
          count: async () => 0,
        },
        farmer: { findMany: async () => [] },
        inboundMessage: { create: async () => ({ id: 'in-1' }) },
      } as unknown as PrismaService,
      { request: async () => 'REQ-2612-0001' } as unknown as CodeService,
      { log: async () => undefined } as unknown as ActivityService,
      {} as AiService,
      {
        get: (key: keyof Env) =>
          key === 'WHATSAPP_APP_SECRET' ? waSecret : key === 'NODE_ENV' ? 'test' : undefined,
      } as unknown as ConfigService<Env, true>,
      {} as WhatsappService,
      {} as SmsService,
    );

    await assert.rejects(
      () =>
        svc.handleInboundWebhook(
          { fromPhone: '9876543210', channel: 'WHATSAPP', text: '1' },
          { rawBody },
        ),
      UnauthorizedException,
    );

    const validSig = `sha256=${createHmac('sha256', waSecret).update(rawBody).digest('hex')}`;
    const accepted = await svc.handleInboundWebhook(
      { fromPhone: '9876543210', channel: 'WHATSAPP', text: '1' },
      { rawBody, signatureHeader: validSig },
    );
    assert.equal(accepted.ok, true);
    assert.equal(accepted.intent, 'SELL_PRODUCE');

    await svc.list({
      page: 1,
      pageSize: 20,
      sortOrder: 'desc',
      search: 'Katarni',
      sortBy: 'title',
    });
    assert.ok(JSON.stringify(capturedFindManyArgs[0]).includes('Katarni'));
  });
});
