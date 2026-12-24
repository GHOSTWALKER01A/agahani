import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type RequestStatus } from '@prisma/client';
import {
  OPEN_REQUEST_STATUSES,
  REQUEST_SLA_HOURS,
  REQUEST_STATUS_TRANSITIONS,
  humanize,
} from '@agahani/shared';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { CodeService } from '../../core/utils/code.service';
import { orderBy, paginate, skipTake } from '../../core/http/pagination';
import { ActivityService } from '../activity/activity.service';
import { assertAssignable } from '../users/assignable';
import { SmsService } from '../../integrations/messaging/sms.service';
import { requestStatusSms } from '../../integrations/messaging/templates';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { REQUEST_LIST_SELECT } from './requests.select';
import { ASSISTANCE_LIST_SELECT } from '../assistance/assistance.select';
import type {
  AddRequestCommentDto,
  AssignRequestDto,
  ChangeRequestStatusDto,
  CreateRequestDto,
  RequestQueryDto,
  UpdateRequestDto,
} from './requests.dto';

const SORTABLE = ['createdAt', 'slaDueAt', 'priority', 'status', 'ticketNo'] as const;
const slaFrom = (from: Date, priority: keyof typeof REQUEST_SLA_HOURS) =>
  new Date(from.getTime() + REQUEST_SLA_HOURS[priority] * 3_600_000);

@Injectable()
export class RequestsService {
  private readonly logger = new Logger(RequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
    private readonly sms: SmsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(dto: CreateRequestDto, actor: AuthUser) {
    let fpoId = dto.fpoId;
    if (dto.farmerId) {
      const farmer = await this.prisma.farmer.findFirst({
        where: { id: dto.farmerId, deletedAt: null },
        select: { fpoId: true },
      });
      if (!farmer) throw new BadRequestException('The selected farmer does not exist');
      fpoId ??= farmer.fpoId ?? undefined;
    }
    if (
      fpoId &&
      !(await this.prisma.fpo.findFirst({
        where: { id: fpoId, deletedAt: null },
        select: { id: true },
      }))
    ) {
      throw new BadRequestException('The selected FPO does not exist');
    }
    if (dto.assignedToId) await assertAssignable(this.prisma, dto.assignedToId);

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const ticketNo = await this.codes.request(tx);
      const request = await tx.farmerRequest.create({
        data: {
          ...dto,
          fpoId,
          ticketNo,
          slaDueAt: slaFrom(now, dto.priority),
          createdById: actor.id,
          events: {
            create: {
              type: 'CREATED',
              toStatus: 'OPEN',
              actorId: actor.id,
              body: `Logged via ${humanize(dto.channel).toLowerCase()}`,
            },
          },
        },
        select: REQUEST_LIST_SELECT,
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'REQUEST',
          entityId: request.id,
          action: 'CREATED',
          summary: `${ticketNo}: ${request.title}`,
        },
        tx,
      );
      return request;
    });
  }

  private buildWhere(q: RequestQueryDto): Prisma.FarmerRequestWhereInput {
    const search = q.search?.trim();
    const and: Prisma.FarmerRequestWhereInput[] = [];
    if (q.bucket === 'open') and.push({ status: { in: [...OPEN_REQUEST_STATUSES] } });
    if (q.bucket === 'resolved') and.push({ status: { in: ['RESOLVED', 'CLOSED', 'REJECTED'] } });
    if (q.overdue)
      and.push({ slaDueAt: { lt: new Date() }, status: { in: [...OPEN_REQUEST_STATUSES] } });
    if (q.stateCode)
      and.push({
        OR: [{ farmer: { stateCode: q.stateCode } }, { fpo: { stateCode: q.stateCode } }],
      });
    if (search) {
      and.push({
        OR: [
          { ticketNo: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
          { farmer: { firstName: { contains: search, mode: 'insensitive' } } },
          { farmer: { village: { contains: search, mode: 'insensitive' } } },
          { fpo: { name: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }
    return {
      status: q.status,
      kind: q.kind,
      category: q.category,
      priority: q.priority,
      farmerId: q.farmerId,
      fpoId: q.fpoId,
      assignedToId: q.assignedToId,
      AND: and,
    };
  }

  async findAll(q: RequestQueryDto) {
    const where = this.buildWhere(q);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.farmerRequest.findMany({
        where,
        select: REQUEST_LIST_SELECT,
        orderBy: orderBy(SORTABLE, q.sortBy, q.sortOrder),
        ...skipTake(q),
      }),
      this.prisma.farmerRequest.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  /** Counts for the status tabs on the Requests page. */
  async counts() {
    const [byStatus, overdue] = await Promise.all([
      this.prisma.farmerRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.farmerRequest.count({
        where: { slaDueAt: { lt: new Date() }, status: { in: [...OPEN_REQUEST_STATUSES] } },
      }),
    ]);
    const map = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) as Partial<
      Record<RequestStatus, number>
    >;
    const open = OPEN_REQUEST_STATUSES.reduce((s, k) => s + (map[k] ?? 0), 0);
    const resolved = (map.RESOLVED ?? 0) + (map.CLOSED ?? 0) + (map.REJECTED ?? 0);
    return { byStatus: map, open, resolved, all: open + resolved, overdue };
  }

  async findOne(id: string) {
    const request = await this.prisma.farmerRequest.findUnique({
      where: { id },
      select: {
        ...REQUEST_LIST_SELECT,
        description: true,
        attachments: true,
        resolutionNote: true,
        createdBy: { select: { id: true, name: true } },
        events: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            type: true,
            fromStatus: true,
            toStatus: true,
            body: true,
            createdAt: true,
            actor: { select: { id: true, name: true } },
          },
        },
        assistance: { select: ASSISTANCE_LIST_SELECT, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  private async getOrThrow(id: string) {
    const r = await this.prisma.farmerRequest.findUnique({
      where: { id },
      include: { farmer: { select: { firstName: true, phone: true } } },
    });
    if (!r) throw new NotFoundException('Request not found');
    return r;
  }

  async update(id: string, dto: UpdateRequestDto, actor: AuthUser) {
    const existing = await this.getOrThrow(id);
    if (dto.assignedToId) await assertAssignable(this.prisma, dto.assignedToId);
    const priorityChanged = dto.priority && dto.priority !== existing.priority;
    const request = await this.prisma.farmerRequest.update({
      where: { id },
      data: {
        ...dto,
        ...(priorityChanged && { slaDueAt: slaFrom(existing.createdAt, dto.priority!) }),
        events: {
          create: {
            type: 'UPDATED',
            actorId: actor.id,
            body: priorityChanged
              ? `Priority changed from ${humanize(existing.priority).toLowerCase()} to ${humanize(dto.priority!).toLowerCase()}`
              : `Updated ${Object.keys(dto).join(', ')}`,
          },
        },
      },
      select: REQUEST_LIST_SELECT,
    });
    return request;
  }

  async changeStatus(id: string, dto: ChangeRequestStatusDto, actor: AuthUser) {
    const existing = await this.getOrThrow(id);
    const allowed = REQUEST_STATUS_TRANSITIONS[existing.status];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `A ${humanize(existing.status).toLowerCase()} request cannot move to ${humanize(dto.status).toLowerCase()}`,
      );
    }
    const reopening =
      (existing.status === 'RESOLVED' && dto.status === 'IN_PROGRESS') ||
      (existing.status === 'REJECTED' && dto.status === 'OPEN');

    const request = await this.prisma.farmerRequest.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.status === 'RESOLVED' && { resolvedAt: new Date(), resolutionNote: dto.note }),
        ...(dto.status === 'REJECTED' && { resolvedAt: new Date(), resolutionNote: dto.note }),
        ...(reopening && { resolvedAt: null, slaDueAt: slaFrom(new Date(), existing.priority) }),
        events: {
          create: {
            type: 'STATUS_CHANGED',
            fromStatus: existing.status,
            toStatus: dto.status,
            body: dto.note,
            actorId: actor.id,
          },
        },
      },
      select: REQUEST_LIST_SELECT,
    });

    await this.activity.log({
      actorId: actor.id,
      entity: 'REQUEST',
      entityId: id,
      action: 'STATUS_CHANGED',
      summary: `${existing.ticketNo} → ${humanize(dto.status).toLowerCase()}`,
    });

    if (dto.notifyFarmer && existing.farmer?.phone) {
      if (!this.config.get('NOTIFY_FARMERS_SMS', { infer: true })) {
        this.logger.log('Farmer SMS skipped: NOTIFY_FARMERS_SMS is false');
      } else {
        this.sms
          .send(
            existing.farmer.phone,
            requestStatusSms({
              firstName: existing.farmer.firstName,
              ticketNo: existing.ticketNo,
              status: dto.status,
            }),
          )
          .catch((e: Error) =>
            this.logger.warn(`Farmer SMS failed for ${existing.ticketNo}: ${e.message}`),
          );
      }
    }
    return request;
  }

  async assign(id: string, dto: AssignRequestDto, actor: AuthUser) {
    await this.getOrThrow(id);
    const assigneeName = dto.assignedToId
      ? await assertAssignable(this.prisma, dto.assignedToId)
      : 'nobody';
    return this.prisma.farmerRequest.update({
      where: { id },
      data: {
        assignedToId: dto.assignedToId,
        events: {
          create: { type: 'ASSIGNED', actorId: actor.id, body: `Assigned to ${assigneeName}` },
        },
      },
      select: REQUEST_LIST_SELECT,
    });
  }

  async comment(id: string, dto: AddRequestCommentDto, actor: AuthUser) {
    await this.getOrThrow(id);
    return this.prisma.requestEvent.create({
      data: { requestId: id, type: 'COMMENT', body: dto.body, actorId: actor.id },
      select: {
        id: true,
        type: true,
        fromStatus: true,
        toStatus: true,
        body: true,
        createdAt: true,
        actor: { select: { id: true, name: true } },
      },
    });
  }
}
