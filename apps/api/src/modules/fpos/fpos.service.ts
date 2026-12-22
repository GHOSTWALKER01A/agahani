import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CreateFpoSchema,
  OPEN_REQUEST_STATUSES,
  sanitizeCsvCell,
  type BulkImportCommitResult,
  type BulkImportPreviewResult,
  type BulkImportRowPreview,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { CryptoService } from '../../core/security/crypto.service';
import { buildEncryptedBankFields } from '../../core/utils/bank-fields';
import { CodeService } from '../../core/utils/code.service';
import { parseCsvRows } from '../../core/utils/csv';
import { orderBy, paginate, skipTake } from '../../core/http/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { FposRepository } from './fpos.repository';
import type { BulkFpoImportDto, CreateFpoDto, FpoQueryDto, UpdateFpoDto } from './fpos.dto';

export const FPO_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  legalForm: true,
  block: true,
  district: true,
  stateCode: true,
  totalMembers: true,
  womenMembers: true,
  chairpersonName: true,
  chairpersonPhone: true,
  primaryCommodities: true,
  partnershipStatus: true,
  giAuthorisedUser: true,
  qualityRating: true,
  qualityBand: true,
  qualityScore: true,
  documentUnderReview: true,
  createdAt: true,
  _count: { select: { farmers: { where: { deletedAt: null } }, requests: true } },
} satisfies Prisma.FpoSelect;

const SORTABLE = ['createdAt', 'name', 'totalMembers', 'district', 'code'] as const;

@Injectable()
export class FposService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: FposRepository,
    private readonly crypto: CryptoService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  async create(dto: CreateFpoDto, actor: AuthUser) {
    const { resourceTypeIds, bankAccountNumber, ...rest } = dto;
    return this.prisma.$transaction(async (tx) => {
      const code = await this.codes.fpo(tx);
      const fpo = await tx.fpo.create({
        data: {
          ...rest,
          code,
          ...buildEncryptedBankFields(this.crypto, bankAccountNumber),
          resourceTypes: { connect: resourceTypeIds.map((id) => ({ id })) },
        },
        select: FPO_LIST_SELECT,
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FPO',
          entityId: fpo.id,
          action: 'CREATED',
          summary: `Registered ${fpo.name} (${fpo.district})`,
        },
        tx,
      );
      return fpo;
    });
  }

  async findAll(q: FpoQueryDto) {
    const search = q.search?.trim();
    const where: Prisma.FpoWhereInput = {
      deletedAt: null,
      stateCode: q.stateCode,
      district: q.district ? { equals: q.district, mode: 'insensitive' } : undefined,
      partnershipStatus: q.partnershipStatus,
      qualityBand: q.qualityBand,
      legalForm: q.legalForm,
      giAuthorisedUser: q.giAuthorisedUser,
      ...(q.resourceTypeId && { resourceTypes: { some: { id: q.resourceTypeId } } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { shortName: { contains: search, mode: 'insensitive' } },
          { code: { contains: search, mode: 'insensitive' } },
          { cin: { contains: search.toUpperCase() } },
          { district: { contains: search, mode: 'insensitive' } },
          { chairpersonName: { contains: search, mode: 'insensitive' } },
          { primaryCommodities: { has: search } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.fpo.findMany({
        where,
        select: FPO_LIST_SELECT,
        orderBy: orderBy(SORTABLE, q.sortBy, q.sortOrder),
        ...skipTake(q),
      }),
      this.prisma.fpo.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async findOne(id: string) {
    const fpo = await this.prisma.fpo.findFirst({
      where: { id, deletedAt: null },
      include: {
        resourceTypes: { select: { id: true, code: true, name: true } },
        relationshipManager: { select: { id: true, name: true } },
        farmers: {
          where: { deletedAt: null },
          select: {
            id: true,
            code: true,
            firstName: true,
            lastName: true,
            village: true,
            totalLandAcres: true,
            status: true,
          },
          orderBy: { firstName: 'asc' },
          take: 50,
        },
      },
    });
    if (!fpo) throw new NotFoundException('FPO not found');

    const [linkedFarmers, openRequests, assistance, suppliedQuantityKg] = await Promise.all([
      this.prisma.farmer.count({ where: { fpoId: id, deletedAt: null } }),
      this.prisma.farmerRequest.count({
        where: { fpoId: id, status: { in: [...OPEN_REQUEST_STATUSES] } },
      }),
      this.prisma.assistanceRecord.aggregate({
        where: { fpoId: id, status: { not: 'CANCELLED' } },
        _sum: { amountInr: true },
      }),
      this.repo.getSuppliedQuantityKg(id),
    ]);

    const { bankAccountEnc: _enc, ...rest } = fpo;
    return {
      ...rest,
      totals: {
        linkedFarmers,
        openRequests,
        assistanceValueInr: Number(assistance._sum.amountInr ?? 0),
        suppliedQuantityKg,
      },
    };
  }

  async update(id: string, dto: UpdateFpoDto, actor: AuthUser) {
    const existing = await this.prisma.fpo.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, partnershipStatus: true },
    });
    if (!existing) throw new NotFoundException('FPO not found');
    const { resourceTypeIds, bankAccountNumber, clearFields, ...rest } = dto;
    const cleared = Object.fromEntries(clearFields.map((f) => [f, null]));
    const fpo = await this.prisma.fpo.update({
      where: { id },
      data: {
        ...rest,
        ...cleared,
        ...buildEncryptedBankFields(this.crypto, bankAccountNumber),
        ...(resourceTypeIds && {
          resourceTypes: { set: resourceTypeIds.map((rid) => ({ id: rid })) },
        }),
      } as Prisma.FpoUncheckedUpdateInput,
      select: FPO_LIST_SELECT,
    });
    const statusChanged =
      rest.partnershipStatus && rest.partnershipStatus !== existing.partnershipStatus;
    await this.activity.log({
      actorId: actor.id,
      entity: 'FPO',
      entityId: id,
      action: statusChanged ? 'STATUS_CHANGED' : 'UPDATED',
      summary: statusChanged
        ? `${fpo.name} moved to ${fpo.partnershipStatus.toLowerCase().replace(/_/g, ' ')}`
        : `Updated ${fpo.name}`,
    });
    return fpo;
  }

  async remove(id: string, actor: AuthUser) {
    const fpo = await this.prisma.fpo.findFirst({ where: { id, deletedAt: null } });
    if (!fpo) throw new NotFoundException('FPO not found');
    await this.prisma.fpo.update({
      where: { id },
      data: { deletedAt: new Date(), partnershipStatus: 'ENDED' },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FPO',
      entityId: id,
      action: 'DELETED',
      summary: `Archived ${fpo.name}`,
    });
    return { ok: true };
  }

  fpoImportTemplate(): string {
    const cols = [
      'name',
      'shortName',
      'legalForm',
      'cin',
      'block',
      'district',
      'stateCode',
      'chairpersonName',
      'chairpersonPhone',
      'totalMembers',
      'primaryCommodities',
      'partnershipStatus',
    ];
    const hi = [
      'एफपीओ का नाम (अनिवार्य)',
      'संक्षिप्त नाम',
      'कानूनी रूप (PRODUCER_COMPANY)',
      'CIN 21 अक्षर',
      'प्रखंड (अनिवार्य)',
      'जिला (अनिवार्य)',
      'राज्य कोड जैसे JH या BR',
      'अध्यक्ष का नाम (अनिवार्य)',
      'अध्यक्ष मोबाइल 10 अंक (अनिवार्य)',
      'कुल सदस्य संख्या',
      'मुख्य फसलें (| से अलग जैसे Chana|Arhar)',
      'स्थिति (PROSPECT/SAMPLING/ACTIVE)',
    ];
    const sample = [
      'Garhwa Kisan Producer Company Ltd',
      'GKPCL',
      'PRODUCER_COMPANY',
      'U01100JH2021PTC016432',
      'Garhwa',
      'Garhwa',
      'JH',
      'Ramesh Yadav',
      '9876543210',
      '620',
      'Chana|Arhar|Paddy',
      'SAMPLING',
    ];
    return (
      '\uFEFF' +
      [
        cols.join(','),
        hi.map(sanitizeCsvCell).join(','),
        sample.map(sanitizeCsvCell).join(','),
      ].join('\n')
    );
  }

  private parseFpoRow(raw: Record<string, string>) {
    const candidate = {
      name: raw.name,
      shortName: raw.shortName,
      legalForm: (raw.legalForm || 'PRODUCER_COMPANY').toUpperCase(),
      cin: raw.cin,
      block: raw.block,
      district: raw.district,
      stateCode: (raw.stateCode || '').toUpperCase(),
      chairpersonName: raw.chairpersonName,
      chairpersonPhone: raw.chairpersonPhone,
      totalMembers: raw.totalMembers || '1',
      primaryCommodities: (raw.primaryCommodities || '')
        .split(/[,|;]/)
        .map((s) => s.trim())
        .filter(Boolean),
      partnershipStatus: (raw.partnershipStatus || 'PROSPECT').toUpperCase(),
    };
    return CreateFpoSchema.safeParse(candidate);
  }

  async previewFpoImport(dto: BulkFpoImportDto): Promise<BulkImportPreviewResult> {
    const { rows } = parseCsvRows(dto.csvText);
    const cins = rows.map((r) => (r.values.cin ?? '').trim().toUpperCase()).filter(Boolean);
    const existing = cins.length
      ? await this.prisma.fpo.findMany({ where: { cin: { in: cins } }, select: { cin: true } })
      : [];
    const existingCin = new Set(existing.map((e) => e.cin));
    const seenCin = new Set<string>();

    const previews: BulkImportRowPreview[] = rows.map((r) => {
      const parsed = this.parseFpoRow(r.values);
      if (!parsed.success) {
        const msg = parsed.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .slice(0, 2)
          .join('; ');
        return {
          rowNumber: r.rowNumber,
          status: 'INVALID',
          summary: r.values.name || `Row ${r.rowNumber}`,
          reason: msg,
        };
      }
      const cin = parsed.data.cin;
      if (cin && (existingCin.has(cin) || seenCin.has(cin))) {
        return {
          rowNumber: r.rowNumber,
          status: 'DUPLICATE',
          summary: `${parsed.data.name} (${cin})`,
          reason: 'CIN already registered',
        };
      }
      if (cin) seenCin.add(cin);
      return {
        rowNumber: r.rowNumber,
        status: 'READY',
        summary: `${parsed.data.name} · ${parsed.data.district}, ${parsed.data.stateCode}`,
      };
    });

    return {
      entity: 'FPO',
      fileName: dto.fileName,
      totalRows: previews.length,
      readyCount: previews.filter((p) => p.status === 'READY').length,
      duplicateCount: previews.filter((p) => p.status === 'DUPLICATE').length,
      invalidCount: previews.filter((p) => p.status === 'INVALID').length,
      rows: previews,
    };
  }

  async commitFpoImport(dto: BulkFpoImportDto, actor: AuthUser): Promise<BulkImportCommitResult> {
    const { rows } = parseCsvRows(dto.csvText);
    const preview = await this.previewFpoImport(dto);
    const readyNumbers = new Set(
      preview.rows.filter((r) => r.status === 'READY').map((r) => r.rowNumber),
    );

    return this.prisma.$transaction(async (tx) => {
      let imported = 0;
      for (const r of rows) {
        if (!readyNumbers.has(r.rowNumber)) continue;
        const parsed = this.parseFpoRow(r.values);
        if (!parsed.success) continue;
        const { resourceTypeIds: _r, bankAccountNumber: _b, ...rest } = parsed.data;
        const code = await this.codes.fpo(tx);
        await tx.fpo.create({ data: { ...rest, code } });
        imported++;
      }

      const log = await tx.importLog.create({
        data: {
          entity: 'FPO',
          fileName: dto.fileName,
          totalRows: preview.totalRows,
          readyRows: preview.readyCount,
          duplicateRows: preview.duplicateCount,
          invalidRows: preview.invalidCount,
          importedRows: imported,
          errors: preview.rows.filter(
            (r) => r.status !== 'READY',
          ) as unknown as Prisma.InputJsonValue,
          importedById: actor.id,
        },
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FPO',
          entityId: log.id,
          action: 'CREATED',
          summary: `CSV imported ${imported} FPO(s) from ${dto.fileName}`,
        },
        tx,
      );

      return {
        entity: 'FPO',
        importedCount: imported,
        skippedCount: preview.totalRows - imported,
        importLogId: log.id,
      };
    });
  }
}
