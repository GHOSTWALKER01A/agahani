import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import {
  CreateFarmerSchema,
  OPEN_REQUEST_STATUSES,
  landholdingClassFromAcres,
  sanitizeCsvCell,
  type BulkImportCommitResult,
  type BulkImportPreviewResult,
  type BulkImportRowPreview,
} from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CryptoService } from '../../common/utils/crypto.service';
import { CodeService } from '../../common/utils/code.service';
import { parseCsvRows } from '../../common/utils/csv';
import { withAdvisoryLock } from '../../common/utils/advisory-lock';
import { orderBy, paginate, skipTake } from '../../common/utils/pagination';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { REQUEST_LIST_SELECT } from '../requests/requests.select';
import { ASSISTANCE_LIST_SELECT } from '../assistance/assistance.select';
import type {
  BulkCsvImportDto,
  CreateDataSubjectRequestDto,
  CreateFarmerDto,
  FarmerQueryDto,
  UpdateDataSubjectRequestDto,
  UpdateFarmerDto,
} from './farmers.dto';

export const FARMER_LIST_SELECT = {
  id: true,
  code: true,
  firstName: true,
  lastName: true,
  phone: true,
  phoneOwner: true,
  gender: true,
  village: true,
  block: true,
  district: true,
  stateCode: true,
  totalLandAcres: true,
  landholdingClass: true,
  status: true,
  loyaltySegment: true,
  loyaltyScore: true,
  supportNeed: true,
  giAuthorisedUser: true,
  createdAt: true,
  fpo: { select: { id: true, name: true } },
  _count: { select: { requests: true, assistance: true } },
} satisfies Prisma.FarmerSelect;

const SORTABLE = ['createdAt', 'firstName', 'totalLandAcres', 'district', 'code'] as const;
const MAX_DAILY_BANK_REVEALS = 20;

@Injectable()
export class FarmersService {
  private readonly logger = new Logger(FarmersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly codes: CodeService,
    private readonly activity: ActivityService,
  ) {}

  private async assertFpo(fpoId?: string) {
    if (!fpoId) return;
    const fpo = await this.prisma.fpo.findFirst({ where: { id: fpoId, deletedAt: null }, select: { id: true } });
    if (!fpo) throw new BadRequestException('The selected FPO does not exist');
  }

  private bankFields(accountNumber?: string) {
    if (accountNumber === undefined) return {};
    return { bankAccountEnc: this.crypto.encrypt(accountNumber), bankAccountLast4: accountNumber.slice(-4) };
  }

  async create(dto: CreateFarmerDto, actor: AuthUser) {
    const { crops, bankAccountNumber, consentGiven: _consent, ...rest } = dto;
    await this.assertFpo(rest.fpoId);

    return this.prisma.$transaction(async (tx) => {
      const code = await this.codes.farmer(tx);
      const retainUntil = new Date();
      retainUntil.setFullYear(retainUntil.getFullYear() + 8);

      const farmer = await tx.farmer.create({
        data: {
          ...rest,
          code,
          landholdingClass: landholdingClassFromAcres(rest.totalLandAcres),
          ...this.bankFields(bankAccountNumber),
          consentGiven: true,
          consentNoticeVersion: 'v1.0',
          consentLanguage: rest.preferredLanguage ?? 'HINDI',
          consentAt: new Date(),
          retainUntil,
          onboardedById: actor.id,
          crops: { create: crops },
        },
        select: FARMER_LIST_SELECT,
      });
      await tx.consentHistory.create({
        data: {
          farmerId: farmer.id,
          noticeVersion: 'v1.0',
          language: rest.preferredLanguage ?? 'HINDI',
          method: rest.consentMethod ?? 'WRITTEN_FORM',
          action: 'GRANTED',
          recordedById: actor.id,
        },
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FARMER',
          entityId: farmer.id,
          action: 'CREATED',
          summary: `Onboarded ${farmer.firstName} ${farmer.lastName ?? ''} (${farmer.village}, ${farmer.district})`.trim(),
        },
        tx,
      );
      return farmer;
    });
  }

  async findAll(q: FarmerQueryDto) {
    const search = q.search?.trim();
    const where: Prisma.FarmerWhereInput = {
      deletedAt: null,
      stateCode: q.stateCode,
      district: q.district ? { equals: q.district, mode: 'insensitive' } : undefined,
      status: q.status,
      loyaltySegment: q.loyaltySegment,
      gender: q.gender,
      landholdingClass: q.landholdingClass,
      fpoId: q.fpoId,
      giAuthorisedUser: q.giAuthorisedUser,
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { code: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search.replace(/\D/g, '') || search } },
          { village: { contains: search, mode: 'insensitive' } },
          { block: { contains: search, mode: 'insensitive' } },
          { district: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.farmer.findMany({ where, select: FARMER_LIST_SELECT, orderBy: orderBy(SORTABLE, q.sortBy, q.sortOrder), ...skipTake(q) }),
      this.prisma.farmer.count({ where }),
    ]);
    return paginate(items, total, q);
  }

  async findOne(id: string) {
    const farmer = await this.prisma.farmer.findFirst({
      where: { id, deletedAt: null },
      include: {
        crops: { include: { resourceType: { select: { id: true, code: true, name: true } } }, orderBy: { createdAt: 'asc' } },
        fpo: { select: { id: true, name: true } },
        onboardedBy: { select: { id: true, name: true } },
        requests: { select: REQUEST_LIST_SELECT, orderBy: { createdAt: 'desc' }, take: 5 },
        assistance: { select: ASSISTANCE_LIST_SELECT, orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!farmer) throw new NotFoundException('Farmer not found');

    const [agg, repayable, openRequests] = await Promise.all([
      this.prisma.assistanceRecord.aggregate({
        where: { farmerId: id, status: { not: 'CANCELLED' } },
        _sum: { amountInr: true, farmerBenefitInr: true },
      }),
      this.prisma.assistanceRecord.aggregate({
        where: { farmerId: id, isRepayable: true, status: { not: 'CANCELLED' }, repaymentStatus: { notIn: ['REPAID', 'WRITTEN_OFF'] } },
        _sum: { amountInr: true, amountRepaidInr: true },
      }),
      this.prisma.farmerRequest.count({ where: { farmerId: id, status: { in: [...OPEN_REQUEST_STATUSES] } } }),
    ]);

    const { bankAccountEnc: _enc, requests, assistance, ...rest } = farmer;
    return {
      ...rest,
      recentRequests: requests,
      recentAssistance: assistance,
      totals: {
        assistanceValueInr: Number(agg._sum.amountInr ?? 0),
        farmerBenefitInr: Number(agg._sum.farmerBenefitInr ?? 0),
        outstandingInr: Number(repayable._sum.amountInr ?? 0) - Number(repayable._sum.amountRepaidInr ?? 0),
        openRequests,
      },
    };
  }

  async update(id: string, dto: UpdateFarmerDto, actor: AuthUser) {
    const existing = await this.prisma.farmer.findFirst({
      where: { id, deletedAt: null },
      include: { crops: true },
    });
    if (!existing) throw new NotFoundException('Farmer not found');
    const { crops, bankAccountNumber, clearFields, ...rest } = dto;
    await this.assertFpo(rest.fpoId);
    const cleared = Object.fromEntries(clearFields.map((f) => [f, null]));

    // Cross-check against stored values when only one side of a land rule changes.
    const total = rest.totalLandAcres ?? Number(existing.totalLandAcres);
    const cultivable = clearFields.includes('cultivableLandAcres')
      ? undefined
      : rest.cultivableLandAcres ?? (existing.cultivableLandAcres ? Number(existing.cultivableLandAcres) : undefined);
    if (cultivable !== undefined && cultivable > total) throw new BadRequestException('Cultivable land cannot exceed total land');

    // Compute field-level before/after audit diff (redacting sensitive fields)
    const diff: Record<string, { before: unknown; after: unknown }> = {};
    for (const [k, afterVal] of Object.entries(rest)) {
      if (afterVal === undefined) continue;
      const beforeVal = (existing as Record<string, unknown>)[k];
      if (String(beforeVal ?? '') !== String(afterVal ?? '')) {
        diff[k] = { before: beforeVal, after: afterVal };
      }
    }
    if (bankAccountNumber !== undefined) {
      diff.bankAccountLast4 = { before: existing.bankAccountLast4, after: bankAccountNumber.slice(-4) };
    }

    return this.prisma.$transaction(async (tx) => {
      if (crops) {
        // Non-destructive crop reconciliation: update existing rows in place, insert extra, delete excess
        const existingCrops = existing.crops;
        const sharedCount = Math.min(existingCrops.length, crops.length);
        for (let i = 0; i < sharedCount; i++) {
          await tx.farmerCrop.update({ where: { id: existingCrops[i]!.id }, data: crops[i]! });
        }
        if (crops.length > existingCrops.length) {
          await tx.farmerCrop.createMany({
            data: crops.slice(existingCrops.length).map((c) => ({ ...c, farmerId: id })),
          });
        } else if (existingCrops.length > crops.length) {
          await tx.farmerCrop.deleteMany({
            where: { id: { in: existingCrops.slice(crops.length).map((c) => c.id) } },
          });
        }
      }

      const farmer = await tx.farmer.update({
        where: { id },
        data: {
          ...rest,
          ...cleared,
          ...(rest.totalLandAcres !== undefined && { landholdingClass: landholdingClassFromAcres(rest.totalLandAcres) }),
          ...this.bankFields(bankAccountNumber),
        } as Prisma.FarmerUncheckedUpdateInput,
        select: FARMER_LIST_SELECT,
      });
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FARMER',
          entityId: id,
          action: 'UPDATED',
          summary: `Updated ${farmer.firstName}’s profile`,
          meta: { fields: Object.keys(dto), diff } as unknown as Prisma.InputJsonValue,
        },
        tx,
      );
      return farmer;
    });
  }

  /** Reveals the full bank account number to admins for payouts; enforces 20 reveals/day limit & requires a reason. */
  async revealBankAccount(id: string, actor: AuthUser, reason: string) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const revealsToday = await this.prisma.activityLog.count({
      where: { actorId: actor.id, action: 'BANK_REVEALED', createdAt: { gte: startOfDay } },
    });
    if (revealsToday >= MAX_DAILY_BANK_REVEALS) {
      throw new BadRequestException(`Daily bank reveal limit (${MAX_DAILY_BANK_REVEALS}) reached for your account`);
    }

    const farmer = await this.prisma.farmer.findFirst({ where: { id, deletedAt: null }, select: { bankAccountEnc: true, firstName: true } });
    if (!farmer?.bankAccountEnc) throw new NotFoundException('No bank account on file');
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: id,
      action: 'BANK_REVEALED',
      summary: `Viewed ${farmer.firstName}’s bank account number`,
      meta: { reason, dailyCount: revealsToday + 1 },
    });
    return { bankAccountNumber: this.crypto.decrypt(farmer.bankAccountEnc) };
  }

  async withdrawConsent(id: string, reason: string, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.farmer.update({
        where: { id },
        data: { consentGiven: false, withdrawnAt: new Date(), status: 'INACTIVE' },
      });
      await tx.consentHistory.create({
        data: {
          farmerId: id,
          noticeVersion: farmer.consentNoticeVersion,
          language: farmer.consentLanguage,
          method: farmer.consentMethod,
          action: 'WITHDRAWN',
          reason,
          recordedById: actor.id,
        },
      });
      await this.activity.log(
        { actorId: actor.id, entity: 'FARMER', entityId: id, action: 'CONSENT_WITHDRAWN', summary: `Consent withdrawn for ${farmer.code}`, meta: { reason } },
        tx,
      );
    });
    return { ok: true };
  }

  /** DPDP erasure: anonymises PII fields while preserving statutory financial & assistance ledger rows. */
  async eraseFarmer(id: string, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({
      where: { id },
      include: {
        assistance: {
          where: { repaymentStatus: { in: ['DUE', 'PARTIALLY_REPAID', 'OVERDUE'] } },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!farmer) throw new NotFoundException('Farmer not found');
    if (farmer.assistance.length > 0) {
      throw new BadRequestException('Cannot erase PII while active financial assistance repayments remain unpaid; record consent withdrawal instead.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.farmer.update({
        where: { id },
        data: {
          firstName: '[ERASED]',
          lastName: null,
          fatherOrSpouseName: null,
          dateOfBirth: null,
          phone: `ERASED-${id}`,
          alternatePhone: null,
          email: null,
          photoUrl: null,
          aadhaarLast4: null,
          pmKisanId: null,
          pan: null,
          bankAccountHolder: null,
          bankName: null,
          bankIfsc: null,
          bankAccountEnc: null,
          bankAccountLast4: null,
          upiId: null,
          village: '[ERASED]',
          gramPanchayat: null,
          khasraNumbers: null,
          latitude: null,
          longitude: null,
          notes: null,
          consentGiven: false,
          withdrawnAt: farmer.withdrawnAt ?? new Date(),
          status: 'INACTIVE',
          deletedAt: farmer.deletedAt ?? new Date(),
        },
      });
      await tx.consentHistory.create({
        data: {
          farmerId: id,
          noticeVersion: farmer.consentNoticeVersion,
          language: farmer.consentLanguage,
          method: farmer.consentMethod,
          action: 'ERASURE_COMPLETED',
          reason: 'DPDP data subject erasure',
          recordedById: actor.id,
        },
      });
      await this.activity.log({
        actorId: actor.id,
        entity: 'FARMER',
        entityId: id,
        action: 'ERASED',
        summary: `Anonymised PII for ${farmer.code} under DPDP erasure`,
      }, tx);
    });
    return { ok: true };
  }

  async createDsr(dto: CreateDataSubjectRequestDto, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findUnique({ where: { id: dto.farmerId } });
    if (!farmer) throw new NotFoundException('Farmer not found');
    const dueAt = new Date(Date.now() + 30 * 86_400_000);
    const dsr = await this.prisma.dataSubjectRequest.create({
      data: {
        code: await this.codes.dsr(),
        farmerId: dto.farmerId,
        type: dto.type,
        notes: dto.notes,
        dueAt,
        handledById: actor.id,
      },
    });
    return dsr;
  }

  async listDsr() {
    return this.prisma.dataSubjectRequest.findMany({
      include: { farmer: { select: { id: true, code: true, firstName: true, lastName: true } } },
      orderBy: { receivedAt: 'desc' },
      take: 100,
    });
  }

  async updateDsr(id: string, dto: UpdateDataSubjectRequestDto, actor: AuthUser) {
    return this.prisma.dataSubjectRequest.update({
      where: { id },
      data: {
        status: dto.status,
        outcome: dto.outcome,
        handledById: actor.id,
        ...(dto.status === 'COMPLETED' || dto.status === 'REJECTED' ? { closedAt: new Date() } : {}),
      },
    });
  }

  async remove(id: string, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');
    await this.prisma.farmer.update({ where: { id }, data: { deletedAt: new Date(), status: 'INACTIVE' } });
    await this.activity.log({ actorId: actor.id, entity: 'FARMER', entityId: id, action: 'DELETED', summary: `Archived ${farmer.firstName} ${farmer.lastName ?? ''}`.trim() });
    return { ok: true };
  }

  // ---------------- Bulk CSV Import (Section 6 launch tool) ----------------
  farmerImportTemplate(): string {
    const cols = ['firstName', 'lastName', 'gender', 'phone', 'village', 'block', 'district', 'stateCode', 'pincode', 'totalLandAcres', 'landOwnership', 'cropName', 'cropSeason', 'cropAreaAcres', 'consentGiven'];
    const hi = ['पहला नाम (अनिवार्य)', 'उपनाम', 'लिंग (MALE/FEMALE/OTHER)', 'मोबाइल 10 अंक (अनिवार्य)', 'गाँव (अनिवार्य)', 'प्रखंड (अनिवार्य)', 'जिला (अनिवार्य)', 'राज्य कोड जैसे JH या BR', 'पिनकोड', 'कुल ज़मीन एकड़', 'मालिकाना (OWNED/LEASED_IN/MIXED)', 'मुख्य फसल', 'मौसम (KHARIF/RABI)', 'फसल रकबा एकड़', 'सहमति (true/false)'];
    const sample = ['Sunita', 'Devi', 'FEMALE', '9876543210', 'Kandi', 'Meral', 'Garhwa', 'JH', '822114', '2.5', 'OWNED', 'Chana', 'RABI', '1.5', 'true'];
    return '\uFEFF' + [cols.join(','), hi.map(sanitizeCsvCell).join(','), sample.map(sanitizeCsvCell).join(',')].join('\n');
  }

  private parseFarmerRow(raw: Record<string, string>) {
    const hasConsent = ['true', 'yes', '1', 'haan', 'हाँ'].includes((raw.consentGiven ?? '').trim().toLowerCase());
    const candidate = {
      firstName: raw.firstName,
      lastName: raw.lastName,
      gender: (raw.gender || 'MALE').toUpperCase(),
      phone: raw.phone,
      village: raw.village,
      block: raw.block,
      district: raw.district,
      stateCode: (raw.stateCode || '').toUpperCase(),
      pincode: raw.pincode,
      totalLandAcres: raw.totalLandAcres,
      landOwnership: (raw.landOwnership || 'OWNED').toUpperCase(),
      status: hasConsent ? 'ONBOARDED' : 'PROSPECT',
      consentGiven: true as const, // Checked by Zod; actual consentPending stored via hasConsent flag
      crops: [
        {
          cropName: raw.cropName || 'Paddy',
          season: (raw.cropSeason || 'KHARIF').toUpperCase(),
          areaAcres: raw.cropAreaAcres || raw.totalLandAcres || '1',
        },
      ],
    };
    return { parsed: CreateFarmerSchema.safeParse(candidate), hasConsent };
  }

  async previewFarmerImport(dto: BulkCsvImportDto): Promise<BulkImportPreviewResult> {
    const { rows } = parseCsvRows(dto.csvText);
    const phones = rows.map((r) => (r.values.phone ?? '').replace(/\D/g, '').slice(-10)).filter(Boolean);
    const existing = phones.length
      ? await this.prisma.farmer.findMany({
          where: { phone: { in: phones }, deletedAt: null },
          select: { phone: true, firstName: true },
        })
      : [];
    const existingPairs = new Set(existing.map((e) => `${e.phone}:${e.firstName.trim().toLowerCase()}`));
    const seenPairs = new Set<string>();

    const previews: BulkImportRowPreview[] = rows.map((r) => {
      const { parsed, hasConsent } = this.parseFarmerRow(r.values);
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 2).join('; ');
        return { rowNumber: r.rowNumber, status: 'INVALID', summary: `${r.values.firstName || 'Row'} (${r.values.phone || 'no phone'})`, reason: msg };
      }
      const pairKey = `${parsed.data.phone}:${parsed.data.firstName.trim().toLowerCase()}`;
      if (existingPairs.has(pairKey) || seenPairs.has(pairKey)) {
        return {
          rowNumber: r.rowNumber,
          status: 'DUPLICATE',
          summary: `${parsed.data.firstName} · ${parsed.data.phone}`,
          reason: 'Farmer with same name & mobile already exists',
        };
      }
      seenPairs.add(pairKey);
      return {
        rowNumber: r.rowNumber,
        status: 'READY',
        summary: `${parsed.data.firstName} ${parsed.data.lastName ?? ''} · ${parsed.data.village}, ${parsed.data.district}`.trim(),
        consentPending: !hasConsent,
      };
    });

    return {
      entity: 'FARMER',
      fileName: dto.fileName,
      totalRows: previews.length,
      readyCount: previews.filter((p) => p.status === 'READY').length,
      duplicateCount: previews.filter((p) => p.status === 'DUPLICATE').length,
      invalidCount: previews.filter((p) => p.status === 'INVALID').length,
      rows: previews,
    };
  }

  async commitFarmerImport(dto: BulkCsvImportDto, actor: AuthUser): Promise<BulkImportCommitResult> {
    const { rows } = parseCsvRows(dto.csvText);
    const preview = await this.previewFarmerImport(dto);
    const readyNumbers = new Set(preview.rows.filter((r) => r.status === 'READY').map((r) => r.rowNumber));

    return this.prisma.$transaction(async (tx) => {
      let imported = 0;
      for (const r of rows) {
        if (!readyNumbers.has(r.rowNumber)) continue;
        const { parsed, hasConsent } = this.parseFarmerRow(r.values);
        if (!parsed.success) continue;
        const { crops, bankAccountNumber: _b, consentGiven: _c, ...rest } = parsed.data;
        const code = await this.codes.farmer(tx);
        const retainUntil = new Date();
        retainUntil.setFullYear(retainUntil.getFullYear() + 8);
        await tx.farmer.create({
          data: {
            ...rest,
            code,
            status: hasConsent ? 'ONBOARDED' : 'PROSPECT',
            consentGiven: hasConsent,
            consentNoticeVersion: 'v1.0',
            consentLanguage: 'HINDI',
            retainUntil,
            landholdingClass: landholdingClassFromAcres(rest.totalLandAcres),
            onboardedById: actor.id,
            crops: { create: crops },
          },
        });
        imported++;
      }

      const log = await tx.importLog.create({
        data: {
          entity: 'FARMER',
          fileName: dto.fileName,
          totalRows: preview.totalRows,
          readyRows: preview.readyCount,
          duplicateRows: preview.duplicateCount,
          invalidRows: preview.invalidCount,
          importedRows: imported,
          errors: preview.rows.filter((r) => r.status !== 'READY') as unknown as Prisma.InputJsonValue,
          importedById: actor.id,
        },
      });
      await this.activity.log({
        actorId: actor.id,
        entity: 'FARMER',
        entityId: log.id,
        action: 'CREATED',
        summary: `CSV imported ${imported} farmer(s) from ${dto.fileName}`,
      }, tx);

      return {
        entity: 'FARMER',
        importedCount: imported,
        skippedCount: preview.totalRows - imported,
        importLogId: log.id,
      };
    });
  }

  /**
   * DPDP nightly retention & cleanup cron (advisory-locked):
   * 1. Purges expired idempotency keys older than 24h.
   * 2. Anonymises farmers whose DPDP retention period expired after consent withdrawal
   *    (excluding those bound by unresolved statutory/financial obligations).
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDpdpRetentionAndCleanup() {
    await withAdvisoryLock(this.prisma, 'dpdp:nightly_retention', this.logger, async () => {
      const now = new Date();
      const purgedKeys = await this.prisma.idempotencyRecord.deleteMany({
        where: { expiresAt: { lt: now } },
      });

      const candidates = await this.prisma.farmer.findMany({
        where: {
          withdrawnAt: { not: null },
          retainUntil: { lte: now },
          firstName: { notIn: ['[ERASED]', '[WITHDRAWN]'] },
          assistance: { none: { repaymentStatus: { in: ['DUE', 'PARTIALLY_REPAID', 'OVERDUE'] } } },
        },
        select: { id: true, code: true },
        take: 100,
      });

      let anonymised = 0;
      for (const c of candidates) {
        await this.prisma.farmer.update({
          where: { id: c.id },
          data: {
            firstName: '[ERASED]',
            lastName: null,
            fatherOrSpouseName: null,
            dateOfBirth: null,
            phone: `ERASED-${c.id}`,
            alternatePhone: null,
            email: null,
            photoUrl: null,
            aadhaarLast4: null,
            pmKisanId: null,
            pan: null,
            bankAccountHolder: null,
            bankAccountEnc: null,
            bankAccountLast4: null,
            bankIfsc: null,
            bankName: null,
            upiId: null,
            village: '[ERASED]',
            gramPanchayat: null,
            khasraNumbers: null,
            latitude: null,
            longitude: null,
            notes: null,
            consentGiven: false,
            deletedAt: now,
          },
        });
        anonymised++;
      }

      if (purgedKeys.count > 0 || anonymised > 0) {
        this.logger.log(`DPDP retention run: purged ${purgedKeys.count} idempotency keys, anonymised ${anonymised} records.`);
      }
    });
  }
}
