import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  PRODUCT_NAMES_BY_SLUG,
  PublicLabResultsJsonSchema,
  type PublicFarmerStory,
  type PublicLabReport,
  type PublicReview,
  type PublicReviewSummary,
  type StateCode,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type {
  CreateFarmerStoryDto,
  CreateLabReportDto,
  CreateReviewDto,
  PublicLabReportsQueryDto,
  PublicReviewsQueryDto,
} from './public.dto';

/** Manages public lab batch transparency reports, customer reviews, and farmer story profiles. */
@Injectable()
export class PublicCmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async labReports(q: PublicLabReportsQueryDto): Promise<PublicLabReport[]> {
    const search = q.q?.trim();
    const rows = await this.prisma.labReport.findMany({
      where: {
        status: { in: ['PUBLISHED', 'HELD_BACK'] },
        ...(q.product && { productSlug: q.product }),
        ...(search && { batchCode: { contains: search, mode: 'insensitive' } }),
        ...(q.month && {
          millingDate: {
            gte: new Date(`${q.month}-01T00:00:00Z`),
            lt: new Date(
              new Date(`${q.month}-01T00:00:00Z`).setUTCMonth(
                new Date(`${q.month}-01T00:00:00Z`).getUTCMonth() + 1,
              ),
            ),
          },
        }),
      },
      orderBy: { millingDate: 'desc' },
      take: 60,
    });
    return rows.map((r) => this.serializeLabReport(r));
  }

  async labReportByBatch(batch: string): Promise<PublicLabReport> {
    const report = await this.prisma.labReport.findFirst({
      where: {
        batchCode: { equals: batch.trim(), mode: 'insensitive' },
        status: { in: ['PUBLISHED', 'HELD_BACK'] },
      },
    });
    if (!report) throw new NotFoundException(`No published lab report found for batch ${batch}`);
    return this.serializeLabReport(report);
  }

  async createLabReport(dto: CreateLabReportDto, actor: AuthUser) {
    const data: Prisma.LabReportCreateInput = {
      batchCode: dto.batchCode,
      productSlug: dto.productSlug,
      packSizeLabel: dto.packSizeLabel,
      millingDate: dto.millingDate ?? new Date(),
      sourcingDistrict: dto.sourcingDistrict,
      sourcingFpo: dto.sourcingFpo,
      labName: dto.labName,
      nablCertNo: dto.nablCertNo,
      nablScopeUrl: dto.nablScopeUrl,
      reportNumber: dto.reportNumber,
      sampleDrawnOn: dto.sampleDrawnOn ?? new Date(),
      reportIssuedOn: dto.reportIssuedOn ?? new Date(),
      results: dto.results as unknown as Prisma.InputJsonValue,
      summaryEn: dto.summaryEn,
      summaryHi: dto.summaryHi,
      pdfUrl: dto.pdfUrl,
      status: dto.status,
      heldBackReason: dto.heldBackReason,
      heldBackAction: dto.heldBackAction,
    };
    const report = await this.prisma.labReport.upsert({
      where: { batchCode: dto.batchCode },
      create: data,
      update: data,
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'RESOURCE',
      entityId: report.id,
      action: 'UPDATED',
      summary: `Saved lab report for batch ${report.batchCode} (${report.status})`,
    });
    return report;
  }

  private serializeLabReport(r: {
    id: string;
    batchCode: string;
    productSlug: string;
    packSizeLabel: string;
    millingDate: Date;
    sourcingDistrict: string;
    sourcingFpo: string | null;
    labName: string;
    nablCertNo: string;
    nablScopeUrl: string | null;
    reportNumber: string;
    sampleDrawnOn: Date;
    reportIssuedOn: Date;
    results: unknown;
    summaryEn: string;
    summaryHi: string;
    pdfUrl: string | null;
    status: string;
    heldBackReason: string | null;
    heldBackAction: string | null;
    harvestSeasonLabel: string | null;
    collectedOn: Date | null;
    checkedOn: Date | null;
    packedOn: Date | null;
    firstSoldOn: Date | null;
  }): PublicLabReport {
    const prod = PRODUCT_NAMES_BY_SLUG[r.productSlug] ?? {
      name: r.productSlug,
      nameHi: r.productSlug,
    };
    const millingIso = r.millingDate.toISOString().slice(0, 10);
    return {
      id: r.id,
      batchCode: r.batchCode,
      productSlug: r.productSlug,
      productName: prod.name,
      productNameHi: prod.nameHi,
      packSizeLabel: r.packSizeLabel,
      millingDate: millingIso,
      sourcingDistrict: r.sourcingDistrict,
      sourcingFpo: r.sourcingFpo,
      labName: r.labName,
      nablCertNo: r.nablCertNo,
      nablScopeUrl: r.nablScopeUrl,
      reportNumber: r.reportNumber,
      sampleDrawnOn: r.sampleDrawnOn.toISOString().slice(0, 10),
      reportIssuedOn: r.reportIssuedOn.toISOString().slice(0, 10),
      results: PublicLabResultsJsonSchema.parse(r.results),
      summaryEn: r.summaryEn,
      summaryHi: r.summaryHi,
      pdfUrl: r.pdfUrl,
      status: r.status === 'HELD_BACK' ? 'HELD_BACK' : 'PUBLISHED',
      heldBackReason: r.heldBackReason,
      heldBackAction: r.heldBackAction,
      journeyDates: {
        harvest: r.harvestSeasonLabel ?? 'Harvested at partner farm',
        collected: r.collectedOn?.toISOString().slice(0, 10) ?? millingIso,
        checked: r.checkedOn?.toISOString().slice(0, 10) ?? millingIso,
        milled: millingIso,
        packed: r.packedOn?.toISOString().slice(0, 10) ?? millingIso,
        firstSold: r.firstSoldOn?.toISOString().slice(0, 10) ?? null,
      },
    };
  }

  async reviews(
    q: PublicReviewsQueryDto,
  ): Promise<{ summary: PublicReviewSummary; items: PublicReview[] }> {
    const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
      q.sort === 'highest'
        ? [{ rating: 'desc' }, { createdAt: 'desc' }]
        : q.sort === 'lowest'
          ? [{ rating: 'asc' }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }];

    const [allApproved, filtered] = await Promise.all([
      this.prisma.review.findMany({ where: { status: 'APPROVED' }, select: { rating: true } }),
      this.prisma.review.findMany({
        where: { status: 'APPROVED', ...(q.product && { productSlug: q.product }) },
        orderBy,
        take: q.limit,
      }),
    ]);

    const totalCount = allApproved.length;
    const avg = totalCount
      ? Math.round((allApproved.reduce((s, r) => s + r.rating, 0) / totalCount) * 10) / 10
      : 0;
    const distribution = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: allApproved.filter((r) => r.rating === stars).length,
    }));

    const items: PublicReview[] = filtered.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      locality: r.locality,
      productSlug: r.productSlug,
      productName: PRODUCT_NAMES_BY_SLUG[r.productSlug]?.name ?? r.productSlug,
      rating: r.rating,
      monthLabel: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(
        r.createdAt,
      ),
      createdAt: r.createdAt.toISOString(),
      body: r.body,
      bodyHi: r.bodyHi,
      photoUrl: r.photoUrl,
      videoUrl: r.videoUrl,
      verified: r.verifiedOrder,
      source: r.source,
      replyText: r.replyText,
      replyBy: r.replyBy,
    }));

    return {
      summary: {
        totalCount,
        averageRating: avg,
        distribution,
        showSummaryBar: totalCount >= 20,
      },
      items,
    };
  }

  async createReview(dto: CreateReviewDto, actor: AuthUser) {
    const review = await this.prisma.review.create({
      data: {
        ...dto,
        repliedAt: dto.replyText ? new Date() : undefined,
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'ENQUIRY',
      entityId: review.id,
      action: 'CREATED',
      summary: `Added review from ${review.customerName}, ${review.locality}`,
    });
    return review;
  }

  async farmerStories(district?: string, crop?: string): Promise<PublicFarmerStory[]> {
    const stories = await this.prisma.farmerStory.findMany({
      where: {
        isPublished: true,
        consentSigned: true,
        withdrawnAt: null,
        ...(district && { district: { contains: district, mode: 'insensitive' } }),
        ...(crop && { cropLabel: { contains: crop, mode: 'insensitive' } }),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return stories.map((s) => ({
      id: s.id,
      slug: s.slug,
      farmerName: s.farmerName,
      farmerNameHi: s.farmerNameHi,
      villageOrBlock: s.villageOrBlock,
      district: s.district,
      stateCode: s.stateCode.trim() as StateCode,
      cropLabel: s.cropLabel,
      cropLabelHi: s.cropLabelHi,
      fpoName: s.fpoName,
      quoteOriginal: s.quoteOriginal,
      quoteEn: s.quoteEn,
      checkedFact: s.checkedFact,
      checkedFactHi: s.checkedFactHi,
      portraitUrl: s.portraitUrl,
      videoUrl: s.videoUrl,
    }));
  }

  async createFarmerStory(dto: CreateFarmerStoryDto, actor: AuthUser) {
    const story = await this.prisma.farmerStory.upsert({
      where: { slug: dto.slug },
      create: {
        slug: dto.slug,
        farmerName: dto.farmerName,
        farmerNameHi: dto.farmerNameHi,
        villageOrBlock: dto.villageOrBlock,
        district: dto.district,
        stateCode: dto.stateCode ?? 'JH',
        cropLabel: dto.cropLabel,
        cropLabelHi: dto.cropLabelHi,
        fpoName: dto.fpoName,
        quoteOriginal: dto.quoteOriginal,
        quoteEn: dto.quoteEn,
        checkedFact: dto.checkedFact,
        checkedFactHi: dto.checkedFactHi,
        portraitUrl: dto.portraitUrl ?? '/images/farmer-sunita.jpg',
        videoUrl: dto.videoUrl,
        consentSigned: dto.consentSigned,
        isPublished: dto.isPublished,
        sortOrder: dto.sortOrder ?? 0,
      },
      update: {
        ...dto,
        ...(dto.stateCode && { stateCode: dto.stateCode }),
      },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: story.id,
      action: 'UPDATED',
      summary: `Saved farmer story for ${story.farmerName}`,
    });
    return story;
  }
}
