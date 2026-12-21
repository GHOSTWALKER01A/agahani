import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import type { MapFeaturesQueryDto } from './geography.dto';

/** Encapsulates parallel map data queries across farmers, parcels, FPOs, hubs, mandis, and delivery zones. */
@Injectable()
export class GeographyMapRepository {
  constructor(private readonly prisma: PrismaService) {}

  async fetchMapLayerData(q: MapFeaturesQueryDto, actor: AuthUser) {
    const territories =
      actor.role === 'FIELD_OFFICER'
        ? await this.prisma.officerTerritory.findMany({
            where: { userId: actor.id },
            select: { block: true, stateCode: true },
          })
        : [];

    const territoryFilter: Prisma.FarmerWhereInput =
      territories.length > 0
        ? {
            OR: territories.map((t) => ({
              stateCode: t.stateCode,
              block: { equals: t.block, mode: 'insensitive' },
            })),
          }
        : {};

    const farmerGeoFilter: Prisma.FarmerWhereInput = {
      deletedAt: null,
      ...(q.stateCode && { stateCode: q.stateCode }),
      ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
      ...(q.city && {
        OR: [
          { district: { contains: q.city.trim(), mode: 'insensitive' } },
          { block: { contains: q.city.trim(), mode: 'insensitive' } },
          { village: { contains: q.city.trim(), mode: 'insensitive' } },
        ],
      }),
      ...(q.segment && { loyaltySegment: q.segment }),
      ...(q.status && { status: q.status }),
      ...(q.crop && { crops: { some: { cropName: { contains: q.crop, mode: 'insensitive' } } } }),
      ...territoryFilter,
    };

    const [
      farmers,
      regionalFarmers,
      parcels,
      fpos,
      stores,
      mandis,
      collectionPoints,
      zones,
      leadsRegional,
      regions,
      latestPrices,
    ] = await Promise.all([
      this.prisma.farmer.findMany({
        where: {
          ...farmerGeoFilter,
          latitude: { gte: q.minLat, lte: q.maxLat },
          longitude: { gte: q.minLng, lte: q.maxLng },
        },
        include: {
          fpo: { select: { name: true } },
          crops: { select: { cropName: true, marketableSurplusQuintal: true } },
          parcels: { select: { areaAcres: true } },
          procurementLots: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { code: true, netWeightKg: true, createdAt: true },
          },
          broadcastItems: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, createdAt: true },
          },
          _count: {
            select: {
              requests: {
                where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD'] } },
              },
            },
          },
        },
        take: 1500,
      }),
      this.prisma.farmer.findMany({
        where: farmerGeoFilter,
        select: {
          stateCode: true,
          district: true,
          block: true,
          latitude: true,
          longitude: true,
          totalLandAcres: true,
          crops: { select: { marketableSurplusQuintal: true } },
          _count: {
            select: {
              requests: {
                where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD'] } },
              },
            },
          },
        },
        take: 3000,
      }),
      q.zoom >= 11
        ? this.prisma.farmParcel.findMany({
            where: {
              centroidLat: { gte: q.minLat, lte: q.maxLat },
              centroidLng: { gte: q.minLng, lte: q.maxLng },
              farmer: {
                deletedAt: null,
                ...(q.stateCode && { stateCode: q.stateCode }),
                ...(q.segment && { loyaltySegment: q.segment }),
                ...territoryFilter,
              },
            },
            include: {
              farmer: {
                select: {
                  id: true,
                  code: true,
                  firstName: true,
                  lastName: true,
                  loyaltySegment: true,
                  totalLandAcres: true,
                },
              },
              capturedBy: { select: { id: true, name: true } },
            },
            take: 1500,
          })
        : Promise.resolve([]),
      this.prisma.fpo.findMany({
        where: {
          deletedAt: null,
          latitude: { not: null },
          longitude: { not: null },
          partnershipStatus: { not: 'ENDED' },
          ...(q.stateCode && { stateCode: q.stateCode }),
          ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
        },
        select: {
          id: true,
          code: true,
          name: true,
          district: true,
          stateCode: true,
          totalMembers: true,
          partnershipStatus: true,
          qualityBand: true,
          latitude: true,
          longitude: true,
        },
      }),
      this.prisma.store.findMany({
        where: {
          deletedAt: null,
          status: { not: 'CLOSED' },
          ...(q.stateCode && { stateCode: q.stateCode }),
          ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
          ...(q.city && { city: { equals: q.city.trim(), mode: 'insensitive' } }),
        },
        select: {
          id: true,
          code: true,
          name: true,
          type: true,
          status: true,
          city: true,
          district: true,
          stateCode: true,
          latitude: true,
          longitude: true,
        },
      }),
      this.prisma.mandi.findMany({
        where: {
          ...(q.stateCode && { stateCode: q.stateCode }),
          ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
        },
      }),
      this.prisma.collectionPoint.findMany({
        where: {
          isActive: true,
          ...(q.stateCode && { stateCode: q.stateCode }),
          ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
        },
        include: { fpo: { select: { id: true, name: true } } },
      }),
      this.prisma.deliveryZone.findMany({ where: { isActive: true } }),
      this.prisma.lead.findMany({
        select: {
          pincode: true,
          city: true,
          state: true,
          locality: true,
          serviceable: true,
          gpsLat: true,
          gpsLng: true,
        },
        take: 2500,
      }),
      this.prisma.region.findMany({ orderBy: [{ level: 'asc' }, { name: 'asc' }], take: 600 }),
      this.prisma.marketPrice.findMany({
        orderBy: { priceDate: 'desc' },
        take: 60,
        include: { resourceType: { select: { name: true } } },
      }),
    ]);

    return {
      farmers,
      regionalFarmers,
      parcels,
      fpos,
      stores,
      mandis,
      collectionPoints,
      zones,
      leadsRegional,
      regions,
      latestPrices,
    };
  }
}
