import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  LatLngPolygonJsonSchema,
  LocalUnitsJsonSchema,
  analyzeParcelPolygon,
  parseParcelGeometryText,
  smoothWalkedTrack,
  type FarmParcelItem,
  type LatLngPoint,
  type LocalUnitConversion,
} from '@agahani/shared';
import { PrismaService } from '../../core/database/prisma.service';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ActivityService } from '../activity/activity.service';
import type { CreateFarmParcelDto, ImportParcelGeometryDto } from './geography.dto';
import { GeographyLocationsService } from './geography.locations.service';

/** Manages farm boundary polygons, KML/GeoJSON imports, overlap detection, and revision history. */
@Injectable()
export class GeographyParcelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly locations: GeographyLocationsService,
  ) {}

  private async getDistrictLocalUnit(district: string): Promise<LocalUnitConversion> {
    const settings = await this.prisma.dashboardSettings
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);
    const units = LocalUnitsJsonSchema.parse(settings?.localUnits);
    return (
      units.find((u) => u.district.toLowerCase() === district.trim().toLowerCase()) ?? {
        district,
        unitName: 'Bigha',
        acresPerUnit: 0.625,
      }
    );
  }

  private async analyzeFarmerParcel(
    farmerId: string,
    district: string,
    method: CreateFarmParcelDto['method'],
    rawVertices: LatLngPoint[],
  ) {
    const vertices = method === 'WALKED' ? smoothWalkedTrack(rawVertices) : rawVertices;
    const localUnit = await this.getDistrictLocalUnit(district);

    const otherParcelsRaw = await this.prisma.farmParcel.findMany({
      where: { farmerId: { not: farmerId }, farmer: { district, deletedAt: null } },
      select: { farmerId: true, vertices: true },
      take: 250,
    });
    const otherParcels = otherParcelsRaw.map((op) => ({
      farmerId: op.farmerId,
      vertices: LatLngPolygonJsonSchema.parse(op.vertices),
    }));

    const analysis = analyzeParcelPolygon(vertices, otherParcels, localUnit.acresPerUnit);
    if (!analysis.valid) {
      throw new BadRequestException(analysis.error || 'Invalid parcel polygon');
    }

    const overlapsFlag = analysis.maxOverlapPct > 10;
    const flaggedReason = overlapsFlag
      ? `Overlaps ${analysis.maxOverlapPct}% with another farmer parcel`
      : null;

    return { vertices, localUnit, analysis, overlapsFlag, flaggedReason };
  }

  async listParcels(farmerId: string): Promise<FarmParcelItem[]> {
    const rows = await this.prisma.farmParcel.findMany({
      where: { farmerId },
      include: {
        capturedBy: { select: { id: true, name: true } },
        history: {
          include: { changedBy: { select: { id: true, name: true } } },
          orderBy: { changedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      farmerId: p.farmerId,
      name: p.name,
      khasraNo: p.khasraNo,
      tenure: p.tenure,
      cropNames: p.cropNames,
      method: p.method,
      accuracyMeters: p.accuracyMeters ? Number(p.accuracyMeters) : null,
      vertices: LatLngPolygonJsonSchema.parse(p.vertices),
      centroidLat: Number(p.centroidLat),
      centroidLng: Number(p.centroidLng),
      areaAcres: Number(p.areaAcres),
      areaHectares: Number(p.areaHectares),
      localUnits: Number(p.localUnits),
      localUnitName: p.localUnitName,
      overlapsFlag: p.overlapsFlag,
      overlapPct: Number(p.overlapPct),
      flaggedReason: p.flaggedReason,
      capturedBy: p.capturedBy,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      history: p.history.map((h) => ({
        id: h.id,
        areaAcres: Number(h.areaAcres),
        changedBy: h.changedBy,
        reason: h.reason,
        changedAt: h.changedAt.toISOString(),
      })),
    }));
  }

  async createParcel(farmerId: string, dto: CreateFarmParcelDto, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id: farmerId, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');

    const { vertices, localUnit, analysis, overlapsFlag, flaggedReason } =
      await this.analyzeFarmerParcel(farmerId, farmer.district, dto.method, dto.vertices);

    return this.prisma.$transaction(async (tx) => {
      const parcel = await tx.farmParcel.create({
        data: {
          farmerId,
          name: dto.name,
          khasraNo: dto.khasraNo,
          tenure: dto.tenure,
          cropNames: dto.cropNames,
          method: dto.method,
          accuracyMeters: dto.accuracyMeters,
          vertices: vertices as unknown as Prisma.InputJsonValue,
          centroidLat: analysis.centroid[0],
          centroidLng: analysis.centroid[1],
          areaAcres: analysis.areaAcres,
          areaHectares: analysis.areaHectares,
          localUnits: analysis.localUnits,
          localUnitName: localUnit.unitName,
          overlapsFlag,
          overlapPct: analysis.maxOverlapPct,
          flaggedReason,
          capturedById: actor.id,
        },
      });
      if (farmer.latitude == null || farmer.longitude == null) {
        await tx.farmer.update({
          where: { id: farmerId },
          data: { latitude: analysis.centroid[0], longitude: analysis.centroid[1] },
        });
        await this.locations.recomputeNearestMandis(
          farmerId,
          analysis.centroid[0],
          analysis.centroid[1],
          tx,
        );
      }
      await this.activity.log(
        {
          actorId: actor.id,
          entity: 'FARMER',
          entityId: farmerId,
          action: 'UPDATED',
          summary: `Mapped parcel "${dto.name}" (${analysis.areaAcres} ac) for ${farmer.code}`,
        },
        tx,
      );
      return parcel;
    });
  }

  async importParcelGeometry(farmerId: string, dto: ImportParcelGeometryDto, actor: AuthUser) {
    let vertices: LatLngPoint[];
    try {
      vertices = parseParcelGeometryText(dto.rawGeometry);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid KML or GeoJSON file',
      );
    }
    const method = dto.rawGeometry.trim().startsWith('<') ? 'KML_IMPORT' : 'GEOJSON_IMPORT';
    return this.createParcel(
      farmerId,
      {
        name: dto.name,
        khasraNo: dto.khasraNo,
        tenure: dto.tenure,
        cropNames: [],
        method,
        vertices,
      },
      actor,
    );
  }

  async updateParcel(
    farmerId: string,
    parcelId: string,
    dto: CreateFarmParcelDto,
    actor: AuthUser,
  ) {
    const existing = await this.prisma.farmParcel.findFirst({ where: { id: parcelId, farmerId } });
    if (!existing) throw new NotFoundException('Parcel not found');

    const farmer = await this.prisma.farmer.findFirstOrThrow({ where: { id: farmerId } });
    const { vertices, analysis, overlapsFlag, flaggedReason } = await this.analyzeFarmerParcel(
      farmerId,
      farmer.district,
      dto.method,
      dto.vertices,
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.farmParcelHistory.create({
        data: {
          parcelId,
          oldVertices: existing.vertices as Prisma.InputJsonValue,
          areaAcres: existing.areaAcres,
          changedById: actor.id,
          reason: dto.changeReason ?? 'Boundary refined',
        },
      });
      return tx.farmParcel.update({
        where: { id: parcelId },
        data: {
          name: dto.name,
          khasraNo: dto.khasraNo,
          tenure: dto.tenure,
          cropNames: dto.cropNames,
          method: dto.method,
          vertices: vertices as unknown as Prisma.InputJsonValue,
          centroidLat: analysis.centroid[0],
          centroidLng: analysis.centroid[1],
          areaAcres: analysis.areaAcres,
          areaHectares: analysis.areaHectares,
          localUnits: analysis.localUnits,
          overlapsFlag,
          overlapPct: analysis.maxOverlapPct,
          flaggedReason,
        },
      });
    });
  }

  async deleteParcel(farmerId: string, parcelId: string, actor: AuthUser) {
    const existing = await this.prisma.farmParcel.findFirst({ where: { id: parcelId, farmerId } });
    if (!existing) throw new NotFoundException('Parcel not found');
    await this.prisma.farmParcel.delete({ where: { id: parcelId } });
    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: farmerId,
      action: 'DELETED',
      summary: `Removed parcel "${existing.name}"`,
    });
    return { ok: true };
  }
}
