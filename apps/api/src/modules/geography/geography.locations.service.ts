import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { haversineKm, type FarmerLocationItem } from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { RoutesDistanceClient } from '../../integrations/google-routes/routes-distance.client';
import { ActivityService } from '../activity/activity.service';
import type {
  CaptureLocationDto,
  RequestShareLocationDto,
  SubmitPublicLocationDto,
} from './geography.dto';

/** Handles GPS capture, public location share tokens, and nearest-mandi distance estimation. */
@Injectable()
export class GeographyLocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly routesClient: RoutesDistanceClient,
  ) {}

  async listFarmerLocations(farmerId: string): Promise<FarmerLocationItem[]> {
    const rows = await this.prisma.farmerLocation.findMany({
      where: { farmerId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((l) => ({
      id: l.id,
      type: l.type,
      latitude: Number(l.latitude),
      longitude: Number(l.longitude),
      accuracyMeters: l.accuracyMeters ? Number(l.accuracyMeters) : null,
      source: l.source,
      lowAccuracyReason: l.lowAccuracyReason,
      photoUrl: l.photoUrl,
      consentAt: l.consentAt.toISOString(),
      verifiedAt: l.verifiedAt?.toISOString() ?? null,
      flaggedForReview: l.flaggedForReview,
      flagReason: l.flagReason,
    }));
  }

  /** Section 4: Officer captures field GPS point (>50m requires written reason; >60km from district centroid flagged). */
  async captureFarmerLocation(farmerId: string, dto: CaptureLocationDto, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id: farmerId, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');
    if (dto.accuracyMeters > 50 && !dto.lowAccuracyReason?.trim()) {
      throw new BadRequestException('Points less accurate than 50 metres require a reason');
    }

    const districtAnchor = await this.prisma.region.findFirst({
      where: {
        level: 'DISTRICT',
        stateCode: farmer.stateCode,
        name: { equals: farmer.district, mode: 'insensitive' },
      },
    });
    let flaggedForReview = false;
    let flagReason: string | undefined;
    if (districtAnchor?.centroidLat && districtAnchor?.centroidLng) {
      const distKm = haversineKm(
        dto.latitude,
        dto.longitude,
        Number(districtAnchor.centroidLat),
        Number(districtAnchor.centroidLng),
      );
      if (distKm > 60) {
        flaggedForReview = true;
        flagReason = `Point is ${Math.round(distKm)} km from ${farmer.district} district centroid`;
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const loc = await tx.farmerLocation.create({
        data: {
          farmerId,
          type: dto.type,
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracyMeters: dto.accuracyMeters,
          source: dto.source,
          lowAccuracyReason: dto.lowAccuracyReason,
          photoUrl: dto.photoUrl,
          verifiedAt: dto.source === 'OFFICER_GPS' ? new Date() : null,
          flaggedForReview,
          flagReason,
        },
      });
      await tx.farmer.update({
        where: { id: farmerId },
        data: { latitude: dto.latitude, longitude: dto.longitude },
      });
      await this.recomputeNearestMandis(farmerId, dto.latitude, dto.longitude, tx);
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FARMER',
          entityId: farmerId,
          action: 'UPDATED',
          summary: `Captured ${dto.type.toLowerCase()} GPS point (±${Math.round(dto.accuracyMeters)}m) for ${farmer.code}`,
        },
        tx,
      );
      return loc;
    });
  }

  /** Recomputes farmer's 2 nearest mandis via Google Routes Distance Matrix (with Haversine fallback). */
  async recomputeNearestMandis(
    farmerId: string,
    lat: number,
    lng: number,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const mandis = await tx.mandi.findMany();
    if (!mandis.length) return;

    const nearest = mandis
      .map((m) => ({
        mandiId: m.id,
        lat: Number(m.latitude),
        lng: Number(m.longitude),
        km: haversineKm(lat, lng, Number(m.latitude), Number(m.longitude)),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 2);

    await tx.farmerMandi.deleteMany({ where: { farmerId } });
    for (let i = 0; i < nearest.length; i++) {
      const m = nearest[i]!;
      const estimate = await this.routesClient.estimateDriveDistanceKm(
        { lat, lng },
        { lat: m.lat, lng: m.lng },
      );
      await tx.farmerMandi.create({
        data: {
          farmerId,
          mandiId: m.mandiId,
          distanceKm: estimate.distanceKm,
          distanceMode: estimate.mode,
          rank: i + 1,
          cachedUntil: estimate.cachedUntil,
        },
      });
    }
  }

  async createShareLocationLink(farmerId: string, dto: RequestShareLocationDto, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id: farmerId, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');

    const rawToken = randomBytes(20).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 72 * 3_600_000);

    await this.prisma.locationRequest.create({
      data: { farmerId, type: dto.type, tokenHash, channel: dto.channel, expiresAt },
    });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: farmerId,
      action: 'UPDATED',
      summary: `Issued 72h share-location link via ${dto.channel} for ${farmer.code}`,
    });
    return {
      token: rawToken,
      sharePath: `/location/${rawToken}`,
      expiresAt: expiresAt.toISOString(),
      channel: dto.channel,
    };
  }

  async inspectPublicLocationToken(rawToken: string) {
    const tokenHash = createHash('sha256').update(rawToken.trim()).digest('hex');
    const req = await this.prisma.locationRequest.findUnique({
      where: { tokenHash },
      include: {
        farmer: { select: { firstName: true, village: true, block: true, district: true } },
      },
    });
    if (!req) throw new NotFoundException('This location link is invalid');
    if (req.usedAt) throw new BadRequestException('This location link has already been used');
    if (req.expiresAt < new Date())
      throw new BadRequestException('This location link expired after 72 hours');
    return {
      farmerFirstName: req.farmer.firstName,
      village: req.farmer.village,
      block: req.farmer.block,
      district: req.farmer.district,
      type: req.type,
      expiresAt: req.expiresAt.toISOString(),
    };
  }

  async submitPublicLocationToken(rawToken: string, dto: SubmitPublicLocationDto) {
    const tokenHash = createHash('sha256').update(rawToken.trim()).digest('hex');
    const req = await this.prisma.locationRequest.findUnique({ where: { tokenHash } });
    if (!req) throw new NotFoundException('This location link is invalid');
    if (req.usedAt) throw new BadRequestException('This location link has already been used');
    if (req.expiresAt < new Date())
      throw new BadRequestException('This location link expired after 72 hours');

    await this.prisma.$transaction(async (tx) => {
      await tx.locationRequest.update({ where: { id: req.id }, data: { usedAt: new Date() } });
      await tx.farmerLocation.create({
        data: {
          farmerId: req.farmerId,
          type: req.type,
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracyMeters: dto.accuracyMeters,
          source: dto.source,
          consentAt: new Date(),
        },
      });
      await tx.farmer.update({
        where: { id: req.farmerId },
        data: { latitude: dto.latitude, longitude: dto.longitude },
      });
      await this.recomputeNearestMandis(req.farmerId, dto.latitude, dto.longitude, tx);
    });
    return { ok: true };
  }
}
