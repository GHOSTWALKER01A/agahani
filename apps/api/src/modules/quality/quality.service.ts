import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  QualityPenaltiesConfigSchema,
  computeFpoQualityScore,
  normaliseQualityUnit,
  type FpoQualitySummary,
  type LabDocumentItem,
  type LabRegisterItem,
  type QualityCheckObservation,
  type QualityLimitItem,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { AiService } from '../../integrations/anthropic/ai.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type {
  ConfirmLabDocumentDto,
  CreateLabDocumentDto,
  CreateLabDto,
  CreateQualityLimitDto,
} from './quality.dto';

@Injectable()
export class QualityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly ai: AiService,
  ) {}

  async listLabs(): Promise<LabRegisterItem[]> {
    const labs = await this.prisma.lab.findMany({ orderBy: { name: 'asc' } });
    const now = new Date();
    return labs.map((l) => ({
      id: l.id,
      name: l.name,
      city: l.city,
      nablCertNo: l.nablCertNo,
      scopeSummary: l.scopeSummary,
      validUntil: l.validUntil.toISOString().slice(0, 10),
      isAccreditationExpired: l.validUntil < now,
    }));
  }

  async createLab(dto: CreateLabDto, actor: AuthUser) {
    const lab = await this.prisma.lab.upsert({
      where: { nablCertNo: dto.nablCertNo },
      create: {
        name: dto.name,
        city: dto.city,
        nablCertNo: dto.nablCertNo,
        scopeSummary: dto.scopeSummary,
        validUntil: new Date(dto.validUntil),
        verifiedById: actor.id,
      },
      update: {
        name: dto.name,
        city: dto.city,
        scopeSummary: dto.scopeSummary,
        validUntil: new Date(dto.validUntil),
        verifiedById: actor.id,
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FPO',
      entityId: lab.id,
      action: 'CREATED',
      summary: `Registered NABL lab ${lab.name} (${lab.nablCertNo})`,
    });
    return lab;
  }

  async listQualityLimits(): Promise<QualityLimitItem[]> {
    const rows = await this.prisma.qualityLimit.findMany({
      orderBy: [{ productSlug: 'asc' }, { parameter: 'asc' }],
    });
    return rows.map((r) => ({
      id: r.id,
      productSlug: r.productSlug,
      parameter: r.parameter,
      maxLimit: Number(r.maxLimit),
      unit: r.unit,
      severity: r.severity,
      source: r.source,
    }));
  }

  async upsertQualityLimit(dto: CreateQualityLimitDto, actor: AuthUser) {
    const row = await this.prisma.qualityLimit.upsert({
      where: { productSlug_parameter: { productSlug: dto.productSlug, parameter: dto.parameter } },
      create: {
        productSlug: dto.productSlug,
        parameter: dto.parameter,
        maxLimit: dto.maxLimit,
        unit: dto.unit,
        severity: dto.severity,
        source: dto.source,
      },
      update: {
        maxLimit: dto.maxLimit,
        unit: dto.unit,
        severity: dto.severity,
        source: dto.source,
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FPO',
      entityId: row.id,
      action: 'UPDATED',
      summary: `Set FSSAI limit ${dto.productSlug} · ${dto.parameter} <= ${dto.maxLimit} ${dto.unit}`,
    });
    return row;
  }

  /** Step 1-3 of Section 7: Upload PDF, run integrity checks, extract structured results via AI. */
  async uploadLabDocument(dto: CreateLabDocumentDto, actor: AuthUser): Promise<LabDocumentItem> {
    const fpo = await this.prisma.fpo.findFirst({ where: { id: dto.fpoId, deletedAt: null } });
    if (!fpo) throw new NotFoundException('FPO not found');

    const fileHash = createHash('sha256').update(dto.pdfBase64OrText).digest('hex');
    const integrityConcerns: string[] = [];

    const [dupHash, dupReport, lab] = await Promise.all([
      this.prisma.labDocument.findFirst({
        where: { fileHash },
        select: { id: true, reportNumber: true },
      }),
      this.prisma.labDocument.findFirst({
        where: { reportNumber: dto.reportNumber },
        select: { id: true, lotCode: true },
      }),
      dto.labId ? this.prisma.lab.findUnique({ where: { id: dto.labId } }) : Promise.resolve(null),
    ]);

    if (dupHash)
      integrityConcerns.push(
        `Same PDF file fingerprint already uploaded on report ${dupHash.reportNumber}`,
      );
    if (dupReport)
      integrityConcerns.push(`Report number ${dto.reportNumber} already exists on another lot`);
    if (!lab) {
      integrityConcerns.push('Lab missing from Agahani verified NABL lab register');
    } else if (lab.validUntil < new Date()) {
      integrityConcerns.push(
        `Lab NABL accreditation expired on ${lab.validUntil.toISOString().slice(0, 10)}`,
      );
    }

    const received = new Date(dto.sampleReceivedOn);
    const issued = new Date(dto.reportIssuedOn);
    if (issued < received) {
      integrityConcerns.push('Report issue date is earlier than sample received date');
    }
    if (!dto.customerNameOnReport.toLowerCase().includes(fpo.name.slice(0, 6).toLowerCase())) {
      integrityConcerns.push(
        `Report customer "${dto.customerNameOnReport}" may not match FPO "${fpo.name}"`,
      );
    }

    const decodedText =
      dto.pdfBase64OrText.startsWith('data:') ||
      /^[A-Za-z0-9+/=]{80,}$/.test(dto.pdfBase64OrText.slice(0, 120))
        ? Buffer.from(dto.pdfBase64OrText.replace(/^data:[^;]+;base64,/, ''), 'base64').toString(
            'utf8',
          )
        : dto.pdfBase64OrText;

    const aiExtract = await this.ai.extractLabDocument({
      productSlug: dto.productSlug,
      customerNameOnReport: dto.customerNameOnReport,
      sampleDescription: dto.sampleDescription,
      rawContent: decodedText,
    });

    const limits = await this.prisma.qualityLimit.findMany({
      where: { productSlug: dto.productSlug },
    });
    const scoredResults = this.scoreLabRows(
      aiExtract.data.results.map((r) => ({ ...r, confidence: r.confidence })),
      limits,
    );

    const doc = await this.prisma.$transaction(async (tx) => {
      const created = await tx.labDocument.create({
        data: {
          fpoId: dto.fpoId,
          lotCode: dto.lotCode,
          batchCode: dto.batchCode,
          productSlug: dto.productSlug,
          labId: lab?.id,
          reportNumber: dto.reportNumber,
          sampleReceivedOn: received,
          reportIssuedOn: issued,
          customerNameOnReport: dto.customerNameOnReport,
          sampleDescription: dto.sampleDescription,
          fileName: dto.fileName,
          fileHash,
          extractedJson: { results: aiExtract.data.results } as unknown as Prisma.InputJsonValue,
          aiConfidence:
            scoredResults.reduce((s, x) => s + x.confidence, 0) / Math.max(1, scoredResults.length),
          aiDrafted: aiExtract.aiDrafted,
          reviewStatus: integrityConcerns.length > 0 ? 'CONCERN_RAISED' : 'PENDING_REVIEW',
          integrityConcerns,
          results: { createMany: { data: scoredResults } },
        },
        include: {
          fpo: { select: { name: true } },
          lab: true,
          results: true,
          confirmedBy: { select: { id: true, name: true } },
        },
      });

      if (integrityConcerns.length > 0) {
        await tx.fpo.update({ where: { id: dto.fpoId }, data: { documentUnderReview: true } });
      }
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FPO',
          entityId: dto.fpoId,
          action: 'CREATED',
          summary: `Uploaded lab document ${dto.reportNumber} (${integrityConcerns.length} integrity flag(s))`,
        },
        tx,
      );
      return created;
    });

    return this.toLabDocItem(doc);
  }

  /** Human review & sign-off step (red HIGH_RISK bands strictly require ADMIN confirmation). */
  async confirmLabDocument(
    docId: string,
    dto: ConfirmLabDocumentDto,
    actor: AuthUser,
  ): Promise<FpoQualitySummary> {
    const doc = await this.prisma.labDocument.findUnique({ where: { id: docId } });
    if (!doc) throw new NotFoundException('Lab document not found');

    const limits = await this.prisma.qualityLimit.findMany({
      where: { productSlug: doc.productSlug },
    });
    const verifiedRows = this.scoreLabRows(
      dto.results.map((r) => ({ ...r, confidence: 1 })),
      limits,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.labResult.deleteMany({ where: { documentId: docId } });
      await tx.labResult.createMany({
        data: verifiedRows.map((r) => ({ ...r, documentId: docId })),
      });
      await tx.labDocument.update({
        where: { id: docId },
        data: {
          reviewStatus: dto.decision,
          adminNote: dto.adminNote,
          confirmedById: actor.id,
          confirmedAt: new Date(),
        },
      });
      await this.recomputeFpoQualityInTx(tx, doc.fpoId, dto.confirmRedBand, dto.adminNote, actor);
    });

    return this.getFpoQuality(doc.fpoId);
  }

  private scoreLabRows(
    rows: { parameter: string; method?: string; value: number; unit: string; confidence: number }[],
    limits: {
      parameter: string;
      unit: string;
      maxLimit: Prisma.Decimal | number;
      severity: 'CRITICAL' | 'MAJOR' | 'MINOR';
    }[],
  ) {
    return rows.map((r) => {
      const limit = limits.find((l) => l.parameter.toLowerCase() === r.parameter.toLowerCase());
      const normVal = limit ? normaliseQualityUnit(r.value, r.unit, limit.unit) : r.value;
      const passed = limit ? normVal <= Number(limit.maxLimit) : true;
      return {
        parameter: r.parameter,
        method: r.method ?? 'Manual / AOAC',
        value: r.value,
        unit: r.unit,
        normalisedValue: normVal,
        limitValue: limit ? Number(limit.maxLimit) : null,
        limitUnit: limit?.unit ?? null,
        passed,
        severity: passed ? null : (limit?.severity ?? ('MINOR' as const)),
        confidence: r.confidence,
      };
    });
  }

  async recomputeFpoQuality(
    fpoId: string,
    confirmRedBand: boolean,
    adminNote: string | undefined,
    actor: AuthUser,
  ): Promise<FpoQualitySummary> {
    await this.prisma.$transaction((tx) =>
      this.recomputeFpoQualityInTx(tx, fpoId, confirmRedBand, adminNote, actor),
    );
    return this.getFpoQuality(fpoId);
  }

  private async recomputeFpoQualityInTx(
    tx: Prisma.TransactionClient,
    fpoId: string,
    confirmRedBand: boolean,
    adminNote: string | undefined,
    actor: AuthUser,
  ): Promise<void> {
    const now = new Date();
    const twelveMonthsAgo = new Date(now.getTime() - 365 * 86_400_000);
    const settings = await tx.dashboardSettings
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);
    const penalties = QualityPenaltiesConfigSchema.parse(settings?.qualityPenalties);

    const [docs, lots, fpo] = await Promise.all([
      tx.labDocument.findMany({
        where: { fpoId, createdAt: { gte: twelveMonthsAgo } },
        include: { results: true },
        orderBy: { createdAt: 'desc' },
      }),
      tx.procurementLot.findMany({ where: { fpoId, createdAt: { gte: twelveMonthsAgo } } }),
      tx.fpo.findFirstOrThrow({ where: { id: fpoId } }),
    ]);

    const observations: QualityCheckObservation[] = [];
    for (const d of docs) {
      const ageMonths = Math.max(0, (now.getTime() - d.createdAt.getTime()) / (30 * 86_400_000));
      const failedRows = d.results.filter((r) => !r.passed);
      if (!failedRows.length) {
        observations.push({ source: 'LAB', ageMonths, failed: false });
      } else {
        for (const f of failedRows) {
          observations.push({
            source: 'LAB',
            ageMonths,
            failed: true,
            severity: f.severity ?? 'MINOR',
          });
        }
      }
    }
    for (const lot of lots) {
      const ageMonths = Math.max(0, (now.getTime() - lot.createdAt.getTime()) / (30 * 86_400_000));
      const failedIntake = Number(lot.moisturePct) > 14 || Number(lot.foreignMatterPct) > 2;
      observations.push({
        source: 'INTAKE',
        ageMonths,
        failed: failedIntake,
        severity: failedIntake ? 'MAJOR' : undefined,
      });
    }

    const confirmedConcern = docs.some((d) => d.reviewStatus === 'CONCERN_RAISED');
    const evaluation = computeFpoQualityScore(observations, penalties, confirmedConcern);
    const isAdmin = actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN';

    let finalBand = evaluation.proposedBand;
    if (evaluation.requiresAdminRedConfirm && (!isAdmin || !confirmRedBand)) {
      finalBand = 'WATCH';
    }

    await tx.fpo.update({
      where: { id: fpoId },
      data: {
        qualityBand: finalBand,
        qualityScore: evaluation.score,
        documentUnderReview: docs.some((d) => d.reviewStatus !== 'CONFIRMED'),
      },
    });
    await tx.fpoQualityScore.create({
      data: {
        fpoId,
        score: evaluation.score,
        band: finalBand,
        parts: evaluation as unknown as Prisma.InputJsonValue,
        note:
          adminNote ??
          (evaluation.requiresAdminRedConfirm && !confirmRedBand
            ? 'Awaiting admin confirmation before setting High risk'
            : 'Evaluated from 12-month lab & intake evidence'),
        confirmedById: actor.id,
      },
    });
    await this.activity.log(
      {
        actorId: actor.id,
        entity: 'FPO',
        entityId: fpoId,
        action: 'UPDATED',
        summary: `FPO ${fpo.code} quality score ${evaluation.score}/100 → ${finalBand}`,
      },
      tx,
    );
  }

  async getFpoQuality(fpoId: string): Promise<FpoQualitySummary> {
    const fpo = await this.prisma.fpo.findFirst({ where: { id: fpoId, deletedAt: null } });
    if (!fpo) throw new NotFoundException('FPO not found');

    const [docs, history] = await Promise.all([
      this.prisma.labDocument.findMany({
        where: { fpoId },
        include: {
          fpo: { select: { name: true } },
          lab: true,
          results: true,
          confirmedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.fpoQualityScore.findMany({
        where: { fpoId },
        include: { confirmedBy: { select: { id: true, name: true } } },
        orderBy: { computedOn: 'desc' },
        take: 20,
      }),
    ]);

    const latestParts = (history[0]?.parts ?? {}) as {
      testedLotsCount12m?: number;
      criticalCount12m?: number;
      majorCount3m?: number;
    };
    return {
      fpoId,
      qualityBand: fpo.qualityBand,
      qualityScore: fpo.qualityScore ?? 100,
      documentUnderReview: fpo.documentUnderReview,
      testedLotsCount12m: latestParts.testedLotsCount12m ?? docs.length,
      criticalCount12m: latestParts.criticalCount12m ?? 0,
      majorCount3m: latestParts.majorCount3m ?? 0,
      documents: docs.map((d) => this.toLabDocItem(d)),
      history: history.map((h) => ({
        id: h.id,
        score: h.score,
        band: h.band,
        note: h.note,
        confirmedBy: h.confirmedBy,
        computedAt: h.computedOn.toISOString(),
      })),
    };
  }

  private toLabDocItem(d: {
    id: string;
    fpoId: string;
    fpo: { name: string };
    lotCode: string | null;
    batchCode: string | null;
    productSlug: string;
    lab: { name: string; nablCertNo: string } | null;
    reportNumber: string;
    sampleReceivedOn: Date;
    reportIssuedOn: Date;
    fileName: string;
    fileHash: string;
    reviewStatus: 'PENDING_REVIEW' | 'CONFIRMED' | 'CONCERN_RAISED';
    integrityConcerns: string[];
    aiConfidence: Prisma.Decimal;
    aiDrafted: boolean;
    results: {
      id: string;
      parameter: string;
      method: string;
      value: Prisma.Decimal;
      unit: string;
      normalisedValue: Prisma.Decimal | null;
      limitValue: Prisma.Decimal | null;
      limitUnit: string | null;
      passed: boolean;
      severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | null;
      confidence: Prisma.Decimal;
    }[];
    confirmedBy: { id: string; name: string } | null;
    confirmedAt: Date | null;
    createdAt: Date;
  }): LabDocumentItem {
    return {
      id: d.id,
      fpoId: d.fpoId,
      fpoName: d.fpo.name,
      lotCode: d.lotCode,
      batchCode: d.batchCode,
      productSlug: d.productSlug,
      labName: d.lab?.name ?? null,
      nablCertNo: d.lab?.nablCertNo ?? null,
      reportNumber: d.reportNumber,
      sampleReceivedOn: d.sampleReceivedOn.toISOString().slice(0, 10),
      reportIssuedOn: d.reportIssuedOn.toISOString().slice(0, 10),
      fileName: d.fileName,
      fileHash: d.fileHash,
      reviewStatus: d.reviewStatus,
      integrityConcerns: d.integrityConcerns,
      aiConfidence: Number(d.aiConfidence),
      aiDrafted: d.aiDrafted,
      results: d.results.map((r) => ({
        id: r.id,
        parameter: r.parameter,
        method: r.method,
        value: Number(r.value),
        unit: r.unit,
        normalisedValue: r.normalisedValue ? Number(r.normalisedValue) : null,
        limitValue: r.limitValue ? Number(r.limitValue) : null,
        limitUnit: r.limitUnit,
        passed: r.passed,
        severity: r.severity,
        confidence: Number(r.confidence),
      })),
      confirmedBy: d.confirmedBy,
      confirmedAt: d.confirmedAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    };
  }
}
