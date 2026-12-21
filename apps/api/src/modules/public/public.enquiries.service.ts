import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';
import { paginate, skipTake } from '../../core/http/pagination';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type { CreateEnquiryDto, EnquiryQueryDto, UpdateEnquiryDto } from './public.dto';

/** Captures and tracks FPO, farmer, retail partner, and general inbound web enquiries. */
@Injectable()
export class PublicEnquiriesService {
  private readonly logger = new Logger(PublicEnquiriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async createEnquiry(dto: CreateEnquiryDto, ip?: string) {
    const { website, ...data } = dto;
    if (website) {
      this.logger.warn('Enquiry honeypot triggered; ignoring');
      return { ok: true };
    }
    const enquiry = await this.prisma.enquiry.create({ data: { ...data, ip } });
    await this.activity.log({
      entity: 'ENQUIRY',
      entityId: enquiry.id,
      action: 'CREATED',
      summary: `New ${dto.kind.toLowerCase().replace('_', ' ')} enquiry from ${dto.name}`,
    });
    return { ok: true };
  }

  async listEnquiries(q: EnquiryQueryDto) {
    const where = { status: q.status, kind: q.kind };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.enquiry.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q) }),
      this.prisma.enquiry.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async updateEnquiry(id: string, dto: UpdateEnquiryDto, actor: AuthUser) {
    const e = await this.prisma.enquiry.update({ where: { id }, data: dto });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: id,
      action: 'STATUS_CHANGED',
      summary: `Enquiry from ${e.name} marked ${e.status.toLowerCase()}`,
    });
    return e;
  }
}
