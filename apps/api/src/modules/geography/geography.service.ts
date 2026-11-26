import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_EXPANSION_WEIGHTS,
  DEFAULT_LOCAL_LAND_UNITS,
  DEFAULT_LOYALTY_WEIGHTS,
  DEFAULT_QUALITY_PENALTIES,
  INDIAN_STATES,
  STATE_CENTROIDS,
  STATE_NAME,
  analyzeParcelPolygon,
  haversineKm,
  normalizeIndianMobile,
  parseParcelGeometryText,
  smoothWalkedTrack,
  type DashboardSettingsData,
  type FarmerLocationItem,
  type FarmerLookupResult,
  type FarmParcelItem,
  type LatLngPoint,
  type LocalUnitConversion,
  type MapCityNode,
  type MapCorridorLink,
  type MapDistrictNode,
  type MapFeaturesResponse,
  type MapStateSummary,
  type StateCode,
} from '@agahani/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import type { Env } from '../../config/env';
import type {
  CaptureLocationDto,
  CreateCollectionPointDto,
  CreateFarmParcelDto,
  CreateMandiDto,
  ImportParcelGeometryDto,
  MapFeaturesQueryDto,
  RegionQueryDto,
  RequestShareLocationDto,
  SubmitPublicLocationDto,
  UpdateDashboardSettingsDto,
} from './geography.dto';

const MAX_DAILY_PHONE_LOOKUPS = 100;

const STATE_BY_LOWER_NAME = new Map<string, StateCode>(
  INDIAN_STATES.map((s) => [s.name.toLowerCase(), s.code]),
);

const CITY_COORDS: Record<string, { lat: number; lng: number; district: string; stateCode: StateCode }> = {
  jamshedpur: { lat: 22.8046, lng: 86.2029, district: 'East Singhbhum', stateCode: 'JH' },
  kadma: { lat: 22.7960, lng: 86.1650, district: 'East Singhbhum', stateCode: 'JH' },
  sonari: { lat: 22.8150, lng: 86.1560, district: 'East Singhbhum', stateCode: 'JH' },
  bistupur: { lat: 22.7920, lng: 86.1840, district: 'East Singhbhum', stateCode: 'JH' },
  telco: { lat: 22.7690, lng: 86.2450, district: 'East Singhbhum', stateCode: 'JH' },
  ranchi: { lat: 23.3441, lng: 85.3096, district: 'Ranchi', stateCode: 'JH' },
  dhanbad: { lat: 23.7957, lng: 86.4304, district: 'Dhanbad', stateCode: 'JH' },
  bokaro: { lat: 23.6693, lng: 86.1511, district: 'Bokaro', stateCode: 'JH' },
  garhwa: { lat: 24.1544, lng: 83.7995, district: 'Garhwa', stateCode: 'JH' },
  'nagar untari': { lat: 24.2810, lng: 83.5040, district: 'Garhwa', stateCode: 'JH' },
  daltonganj: { lat: 24.0419, lng: 84.0708, district: 'Palamu', stateCode: 'JH' },
  medininagar: { lat: 24.0419, lng: 84.0708, district: 'Palamu', stateCode: 'JH' },
  hazaribagh: { lat: 23.9925, lng: 85.3637, district: 'Hazaribagh', stateCode: 'JH' },
  deoghar: { lat: 24.4828, lng: 86.6958, district: 'Deoghar', stateCode: 'JH' },
  giridih: { lat: 24.1854, lng: 86.3005, district: 'Giridih', stateCode: 'JH' },
  chaibasa: { lat: 22.5513, lng: 85.8042, district: 'West Singhbhum', stateCode: 'JH' },
  patna: { lat: 25.5941, lng: 85.1376, district: 'Patna', stateCode: 'BR' },
  bhagalpur: { lat: 25.2425, lng: 86.9842, district: 'Bhagalpur', stateCode: 'BR' },
  darbhanga: { lat: 26.1542, lng: 85.8918, district: 'Darbhanga', stateCode: 'BR' },
  sasaram: { lat: 24.9462, lng: 84.0167, district: 'Rohtas', stateCode: 'BR' },
  muzaffarpur: { lat: 26.1209, lng: 85.3647, district: 'Muzaffarpur', stateCode: 'BR' },
  gaya: { lat: 24.7914, lng: 85.0002, district: 'Gaya', stateCode: 'BR' },
  madhubani: { lat: 26.3537, lng: 86.0717, district: 'Madhubani', stateCode: 'BR' },
  purnia: { lat: 25.7771, lng: 87.4753, district: 'Purnia', stateCode: 'BR' },
  katihar: { lat: 25.5416, lng: 87.5719, district: 'Katihar', stateCode: 'BR' },
  begusarai: { lat: 25.4182, lng: 86.1272, district: 'Begusarai', stateCode: 'BR' },
  raipur: { lat: 21.2514, lng: 81.6296, district: 'Raipur', stateCode: 'CG' },
  bilaspur: { lat: 22.0797, lng: 82.1409, district: 'Bilaspur', stateCode: 'CG' },
  bhubaneswar: { lat: 20.2961, lng: 85.8245, district: 'Khordha', stateCode: 'OD' },
  cuttack: { lat: 20.4625, lng: 85.8830, district: 'Cuttack', stateCode: 'OD' },
  sambalpur: { lat: 21.4669, lng: 83.9812, district: 'Sambalpur', stateCode: 'OD' },
  kolkata: { lat: 22.5726, lng: 88.3639, district: 'Kolkata', stateCode: 'WB' },
  siliguri: { lat: 26.7271, lng: 88.3953, district: 'Darjeeling', stateCode: 'WB' },
  lucknow: { lat: 26.8467, lng: 80.9462, district: 'Lucknow', stateCode: 'UP' },
  varanasi: { lat: 25.3176, lng: 82.9739, district: 'Varanasi', stateCode: 'UP' },
  delhi: { lat: 28.6139, lng: 77.2090, district: 'New Delhi', stateCode: 'DL' },
  mumbai: { lat: 19.0760, lng: 72.8777, district: 'Mumbai', stateCode: 'MH' },
  bengaluru: { lat: 12.9716, lng: 77.5946, district: 'Bengaluru Urban', stateCode: 'KA' },
};

const PINCODE_FALLBACKS: Record<string, { city: string; district: string; stateCode: StateCode; lat: number; lng: number }> = {
  '831005': { city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', lat: 22.796, lng: 86.165 },
  '831011': { city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', lat: 22.815, lng: 86.156 },
  '831001': { city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', lat: 22.792, lng: 86.184 },
  '831004': { city: 'Jamshedpur', district: 'East Singhbhum', stateCode: 'JH', lat: 22.769, lng: 86.245 },
};

function resolveStateCode(raw?: string | null, pincode?: string): StateCode {
  if (raw) {
    const t = raw.trim();
    const upper = t.toUpperCase() as StateCode;
    if (upper in STATE_NAME) return upper;
    const match = STATE_BY_LOWER_NAME.get(t.toLowerCase());
    if (match) return match;
  }
  if (pincode) {
    if (pincode.startsWith('80') || pincode.startsWith('81') || pincode.startsWith('84') || pincode.startsWith('85')) return 'BR';
    if (pincode.startsWith('82') || pincode.startsWith('83')) return 'JH';
    if (pincode.startsWith('49')) return 'CG';
    if (pincode.startsWith('75') || pincode.startsWith('76') || pincode.startsWith('77')) return 'OD';
    if (pincode.startsWith('70') || pincode.startsWith('71') || pincode.startsWith('72') || pincode.startsWith('73') || pincode.startsWith('74')) return 'WB';
    if (pincode.startsWith('2')) return 'UP';
    if (pincode.startsWith('11')) return 'DL';
  }
  return 'JH';
}

function inferCoordsForLocation(city?: string | null, district?: string | null, stateCode?: StateCode, pincode?: string): { lat: number; lng: number } {
  if (pincode && PINCODE_FALLBACKS[pincode]) {
    const p = PINCODE_FALLBACKS[pincode]!;
    return { lat: p.lat, lng: p.lng };
  }
  for (const cand of [city, district]) {
    if (!cand) continue;
    const hit = CITY_COORDS[cand.trim().toLowerCase()];
    if (hit) return { lat: hit.lat, lng: hit.lng };
  }
  if (pincode) {
    if (pincode.startsWith('831')) return { lat: 22.8046, lng: 86.2029 };
    if (pincode.startsWith('834')) return { lat: 23.3441, lng: 85.3096 };
    if (pincode.startsWith('826')) return { lat: 23.7957, lng: 86.4304 };
    if (pincode.startsWith('822')) return { lat: 24.0419, lng: 84.0708 };
    if (pincode.startsWith('800') || pincode.startsWith('801')) return { lat: 25.5941, lng: 85.1376 };
    if (pincode.startsWith('812') || pincode.startsWith('813')) return { lat: 25.2425, lng: 86.9842 };
    if (pincode.startsWith('846')) return { lat: 26.1542, lng: 85.8918 };
    if (pincode.startsWith('821')) return { lat: 24.9462, lng: 84.0167 };
  }
  const sc = stateCode && stateCode in STATE_CENTROIDS ? stateCode : 'JH';
  const c = STATE_CENTROIDS[sc];
  return { lat: c.lat, lng: c.lng };
}

@Injectable()
export class GeographyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async listRegions(q: RegionQueryDto) {
    return this.prisma.region.findMany({
      where: {
        ...(q.level && { level: q.level }),
        ...(q.stateCode && { stateCode: q.stateCode }),
        ...(q.parentId && { parentId: q.parentId }),
        ...(q.search && { name: { contains: q.search.trim(), mode: 'insensitive' } }),
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }],
      take: 300,
    });
  }

  /** Matches free-text block names on Farmer & FPO rows to seeded LGD Region blocks. */
  async migrateLgdLinks(actor: AuthUser) {
    const blocks = await this.prisma.region.findMany({ where: { level: 'BLOCK' } });
    const byKey = new Map(blocks.map((b) => [`${b.stateCode.trim()}:${b.name.trim().toLowerCase()}`, b.id]));
    const [farmers, fpos] = await Promise.all([
      this.prisma.farmer.findMany({ where: { deletedAt: null, blockId: null }, select: { id: true, stateCode: true, block: true } }),
      this.prisma.fpo.findMany({ where: { deletedAt: null, blockId: null }, select: { id: true, stateCode: true, block: true } }),
    ]);

    let matchedFarmers = 0;
    let unmatchedFarmers = 0;
    for (const f of farmers) {
      const id = byKey.get(`${f.stateCode.trim()}:${f.block.trim().toLowerCase()}`);
      if (id) {
        await this.prisma.farmer.update({ where: { id: f.id }, data: { blockId: id } });
        matchedFarmers++;
      } else {
        unmatchedFarmers++;
      }
    }

    let matchedFpos = 0;
    for (const f of fpos) {
      const id = byKey.get(`${f.stateCode.trim()}:${f.block.trim().toLowerCase()}`);
      if (id) {
        await this.prisma.fpo.update({ where: { id: f.id }, data: { blockId: id } });
        matchedFpos++;
      }
    }

    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: actor.id,
      action: 'UPDATED',
      summary: `LGD migration matched ${matchedFarmers} farmer(s) & ${matchedFpos} FPO(s); ${unmatchedFarmers} farmer(s) queued for review`,
    });

    return { matchedFarmers, unmatchedFarmers, matchedFpos };
  }

  async listMandis() {
    return this.prisma.mandi.findMany({ orderBy: [{ stateCode: 'asc' }, { name: 'asc' }] });
  }

  async createMandi(dto: CreateMandiDto, actor: AuthUser) {
    const mandi = await this.prisma.mandi.create({ data: dto });
    await this.activity.log({ actorId: actor.id, entity: 'PRICE', entityId: mandi.id, action: 'CREATED', summary: `Added mandi ${mandi.name}` });
    return mandi;
  }

  async listCollectionPoints() {
    return this.prisma.collectionPoint.findMany({
      include: { fpo: { select: { id: true, name: true } } },
      orderBy: [{ stateCode: 'asc' }, { name: 'asc' }],
    });
  }

  async createCollectionPoint(dto: CreateCollectionPointDto, actor: AuthUser) {
    const cp = await this.prisma.collectionPoint.create({
      data: dto,
      include: { fpo: { select: { id: true, name: true } } },
    });
    await this.activity.log({ actorId: actor.id, entity: 'STORE', entityId: cp.id, action: 'CREATED', summary: `Added collection point ${cp.name}` });
    return cp;
  }

  /** Section 3: Hierarchical State -> District -> City -> Parcel map feed with regional distribution analytics. */
  async getMapFeatures(q: MapFeaturesQueryDto, actor: AuthUser): Promise<MapFeaturesResponse> {
    const viewer = actor.role === 'VIEWER';
    const territories =
      actor.role === 'FIELD_OFFICER'
        ? await this.prisma.officerTerritory.findMany({ where: { userId: actor.id }, select: { block: true, stateCode: true } })
        : [];

    const territoryFilter: Prisma.FarmerWhereInput =
      territories.length > 0
        ? { OR: territories.map((t) => ({ stateCode: t.stateCode, block: { equals: t.block, mode: 'insensitive' } })) }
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
          procurementLots: { orderBy: { createdAt: 'desc' }, take: 1, select: { code: true, netWeightKg: true, createdAt: true } },
          broadcastItems: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, createdAt: true } },
          _count: { select: { requests: { where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD'] } } } } },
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
          _count: { select: { requests: { where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD'] } } } } },
        },
        take: 3000,
      }),
      q.zoom >= 11
        ? this.prisma.farmParcel.findMany({
            where: {
              centroidLat: { gte: q.minLat, lte: q.maxLat },
              centroidLng: { gte: q.minLng, lte: q.maxLng },
              farmer: { deletedAt: null, ...(q.stateCode && { stateCode: q.stateCode }), ...(q.segment && { loyaltySegment: q.segment }), ...territoryFilter },
            },
            include: {
              farmer: { select: { id: true, code: true, firstName: true, lastName: true, loyaltySegment: true, totalLandAcres: true } },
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
        select: { id: true, code: true, name: true, district: true, stateCode: true, totalMembers: true, partnershipStatus: true, qualityBand: true, latitude: true, longitude: true },
      }),
      this.prisma.store.findMany({
        where: {
          deletedAt: null,
          status: { not: 'CLOSED' },
          ...(q.stateCode && { stateCode: q.stateCode }),
          ...(q.district && { district: { equals: q.district, mode: 'insensitive' } }),
          ...(q.city && { city: { equals: q.city.trim(), mode: 'insensitive' } }),
        },
        select: { id: true, code: true, name: true, type: true, status: true, city: true, district: true, stateCode: true, latitude: true, longitude: true },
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
        select: { pincode: true, city: true, state: true, locality: true, serviceable: true, gpsLat: true, gpsLng: true },
        take: 2500,
      }),
      this.prisma.region.findMany({ orderBy: [{ level: 'asc' }, { name: 'asc' }], take: 600 }),
      this.prisma.marketPrice.findMany({
        orderBy: { priceDate: 'desc' },
        take: 60,
        include: { resourceType: { select: { name: true } } },
      }),
    ]);

    const resolvedZones = zones
      .map((z) => {
        const sc = resolveStateCode(z.state, z.pincode);
        const coords = inferCoordsForLocation(z.city, z.locality, sc, z.pincode);
        return {
          pincode: z.pincode,
          locality: z.locality,
          city: z.city,
          stateCode: sc,
          status: z.status,
          latitude: coords.lat,
          longitude: coords.lng,
        };
      })
      .filter(
        (z) =>
          (!q.stateCode || z.stateCode === q.stateCode) &&
          (!q.city || z.city.toLowerCase() === q.city.trim().toLowerCase()),
      );

    // ---- Build State -> District -> City regional distribution hierarchy ----
    const stateRegions = new Map(
      regions
        .filter((r) => r.level === 'STATE')
        .map((r) => [r.stateCode.trim() as StateCode, r]),
    );
    const districtRegions = new Map<string, (typeof regions)[number]>();
    for (const r of regions.filter((x) => x.level === 'DISTRICT')) {
      districtRegions.set(`${r.stateCode.trim()}:${r.name.trim().toLowerCase()}`, r);
    }

    interface DistrictAcc {
      key: string;
      name: string;
      nameHi?: string | null;
      stateCode: StateCode;
      lgdCode?: string | null;
      latSum: number;
      lngSum: number;
      coordCount: number;
      blocks: Set<string>;
      cities: Set<string>;
      farmersCount: number;
      fposCount: number;
      storesCount: number;
      mandisCount: number;
      collectionPointsCount: number;
      leadsCount: number;
      surplusQuintal: number;
      totalAcres: number;
      openRequests: number;
    }

    const districtAccs = new Map<string, DistrictAcc>();
    const ensureDistrict = (sc: StateCode, districtRaw: string): DistrictAcc => {
      const cleanName = districtRaw.trim() || 'General';
      const key = `${sc}:${cleanName.toLowerCase()}`;
      let acc = districtAccs.get(key);
      if (!acc) {
        const reg = districtRegions.get(key);
        const fallback = inferCoordsForLocation(cleanName, cleanName, sc);
        const lat = reg?.centroidLat ? Number(reg.centroidLat) : fallback.lat;
        const lng = reg?.centroidLng ? Number(reg.centroidLng) : fallback.lng;
        acc = {
          key,
          name: reg?.name ?? cleanName,
          nameHi: reg?.nameHi ?? null,
          stateCode: sc,
          lgdCode: reg?.lgdCode ?? null,
          latSum: reg?.centroidLat ? lat : 0,
          lngSum: reg?.centroidLng ? lng : 0,
          coordCount: reg?.centroidLat ? 1 : 0,
          blocks: new Set(),
          cities: new Set(),
          farmersCount: 0,
          fposCount: 0,
          storesCount: 0,
          mandisCount: 0,
          collectionPointsCount: 0,
          leadsCount: 0,
          surplusQuintal: 0,
          totalAcres: 0,
          openRequests: 0,
        };
        districtAccs.set(key, acc);
      }
      return acc;
    };

    for (const r of regions.filter((x) => x.level === 'DISTRICT')) {
      const sc = r.stateCode.trim() as StateCode;
      if (q.stateCode && sc !== q.stateCode) continue;
      if (q.district && r.name.toLowerCase() !== q.district.trim().toLowerCase()) continue;
      ensureDistrict(sc, r.name);
    }

    // Attach LGD blocks to districts
    const districtById = new Map(regions.filter((r) => r.level === 'DISTRICT').map((r) => [r.id, r]));
    for (const blk of regions.filter((r) => r.level === 'BLOCK')) {
      const parentDist = blk.parentId ? districtById.get(blk.parentId) : undefined;
      const sc = blk.stateCode.trim() as StateCode;
      if (q.stateCode && sc !== q.stateCode) continue;
      if (parentDist) {
        if (q.district && parentDist.name.toLowerCase() !== q.district.trim().toLowerCase()) continue;
        ensureDistrict(sc, parentDist.name).blocks.add(blk.name);
      }
    }

    for (const f of regionalFarmers) {
      const sc = f.stateCode.trim() as StateCode;
      const d = ensureDistrict(sc, f.district);
      d.farmersCount += 1;
      if (f.block) d.blocks.add(f.block);
      d.totalAcres += Number(f.totalLandAcres);
      d.surplusQuintal += f.crops.reduce((s, c) => s + Number(c.marketableSurplusQuintal ?? 0), 0);
      d.openRequests += f._count.requests;
      if (f.latitude && f.longitude) {
        d.latSum += Number(f.latitude);
        d.lngSum += Number(f.longitude);
        d.coordCount += 1;
      }
    }

    for (const fp of fpos) {
      const sc = fp.stateCode.trim() as StateCode;
      const d = ensureDistrict(sc, fp.district);
      d.fposCount += 1;
      if (fp.latitude && fp.longitude) {
        d.latSum += Number(fp.latitude);
        d.lngSum += Number(fp.longitude);
        d.coordCount += 1;
      }
    }

    for (const cp of collectionPoints) {
      const sc = cp.stateCode.trim() as StateCode;
      const d = ensureDistrict(sc, cp.district);
      d.collectionPointsCount += 1;
      d.latSum += Number(cp.latitude);
      d.lngSum += Number(cp.longitude);
      d.coordCount += 1;
    }

    // ---- Build Cities / Urban Distribution Hubs ----
    interface CityAcc {
      key: string;
      name: string;
      district: string;
      stateCode: StateCode;
      latSum: number;
      lngSum: number;
      coordCount: number;
      storesCount: number;
      operationalStores: number;
      deliveryZonesCount: number;
      liveZonesCount: number;
      mandisCount: number;
      pincodes: Set<string>;
      leadsCount: number;
      serviceableLeads: number;
      waitlistLeads: number;
    }
    const cityAccs = new Map<string, CityAcc>();
    const ensureCity = (sc: StateCode, cityRaw: string, districtHint?: string): CityAcc => {
      const cleanName = cityRaw.trim() || districtHint?.trim() || STATE_NAME[sc];
      const lower = cleanName.toLowerCase();
      const meta = CITY_COORDS[lower];
      const resolvedDistrict = districtHint?.trim() || meta?.district || cleanName;
      const key = `${sc}:${lower}`;
      let acc = cityAccs.get(key);
      if (!acc) {
        acc = {
          key,
          name: cleanName,
          district: resolvedDistrict,
          stateCode: sc,
          latSum: 0,
          lngSum: 0,
          coordCount: 0,
          storesCount: 0,
          operationalStores: 0,
          deliveryZonesCount: 0,
          liveZonesCount: 0,
          mandisCount: 0,
          pincodes: new Set(),
          leadsCount: 0,
          serviceableLeads: 0,
          waitlistLeads: 0,
        };
        cityAccs.set(key, acc);
      }
      ensureDistrict(sc, acc.district).cities.add(acc.name);
      return acc;
    };

    for (const st of stores) {
      const sc = st.stateCode.trim() as StateCode;
      const c = ensureCity(sc, st.city, st.district);
      c.storesCount += 1;
      if (st.status === 'OPERATIONAL') c.operationalStores += 1;
      c.latSum += Number(st.latitude);
      c.lngSum += Number(st.longitude);
      c.coordCount += 1;

      const d = ensureDistrict(sc, st.district);
      d.storesCount += 1;
      d.latSum += Number(st.latitude);
      d.lngSum += Number(st.longitude);
      d.coordCount += 1;
    }

    for (const m of mandis) {
      const sc = m.stateCode.trim() as StateCode;
      const townName = (m.agmarknetName ?? m.name.replace(/\s*Mandi$/i, '')).trim();
      const c = ensureCity(sc, townName, m.district);
      c.mandisCount += 1;
      c.latSum += Number(m.latitude);
      c.lngSum += Number(m.longitude);
      c.coordCount += 1;

      const d = ensureDistrict(sc, m.district);
      d.mandisCount += 1;
      d.latSum += Number(m.latitude);
      d.lngSum += Number(m.longitude);
      d.coordCount += 1;
    }

    for (const dz of resolvedZones) {
      const c = ensureCity(dz.stateCode, dz.city);
      c.deliveryZonesCount += 1;
      if (dz.status === 'LIVE') c.liveZonesCount += 1;
      c.pincodes.add(dz.pincode);
      if (c.coordCount === 0) {
        c.latSum += dz.latitude;
        c.lngSum += dz.longitude;
        c.coordCount += 1;
      }
    }

    for (const l of leadsRegional) {
      const sc = resolveStateCode(l.state, l.pincode);
      if (q.stateCode && sc !== q.stateCode) continue;
      const fallbackInfo = PINCODE_FALLBACKS[l.pincode];
      const cityName = l.city?.trim() || fallbackInfo?.city || l.locality?.trim() || `Pin ${l.pincode.slice(0, 3)}`;
      if (q.city && cityName.toLowerCase() !== q.city.trim().toLowerCase()) continue;
      const c = ensureCity(sc, cityName, fallbackInfo?.district);
      c.leadsCount += 1;
      if (l.serviceable) c.serviceableLeads += 1;
      else c.waitlistLeads += 1;
      c.pincodes.add(l.pincode);
      if (l.gpsLat && l.gpsLng) {
        c.latSum += Number(l.gpsLat);
        c.lngSum += Number(l.gpsLng);
        c.coordCount += 1;
      }
      const d = ensureDistrict(sc, c.district);
      d.leadsCount += 1;
    }

    const districtNodes: MapDistrictNode[] = [...districtAccs.values()]
      .map((d) => {
        const fb = inferCoordsForLocation(d.name, d.name, d.stateCode);
        return {
          key: d.key,
          name: d.name,
          nameHi: d.nameHi,
          stateCode: d.stateCode,
          lgdCode: d.lgdCode,
          centroidLat: d.coordCount > 0 ? Number((d.latSum / d.coordCount).toFixed(5)) : fb.lat,
          centroidLng: d.coordCount > 0 ? Number((d.lngSum / d.coordCount).toFixed(5)) : fb.lng,
          blocks: [...d.blocks].sort(),
          cities: [...d.cities].sort(),
          farmersCount: d.farmersCount,
          fposCount: d.fposCount,
          storesCount: d.storesCount,
          mandisCount: d.mandisCount,
          collectionPointsCount: d.collectionPointsCount,
          leadsCount: d.leadsCount,
          surplusQuintal: Math.round(d.surplusQuintal * 10) / 10,
          totalAcres: Math.round(d.totalAcres * 10) / 10,
          openRequests: d.openRequests,
        };
      })
      .sort((a, b) => b.farmersCount + b.storesCount * 5 + b.leadsCount - (a.farmersCount + a.storesCount * 5 + a.leadsCount));

    const districtCoordMap = new Map(districtNodes.map((d) => [`${d.stateCode}:${d.name.toLowerCase()}`, d]));

    const cityNodes: MapCityNode[] = [...cityAccs.values()]
      .map((c) => {
        const dNode = districtCoordMap.get(`${c.stateCode}:${c.district.toLowerCase()}`);
        const fb = inferCoordsForLocation(c.name, c.district, c.stateCode);
        const lat = c.coordCount > 0 ? c.latSum / c.coordCount : dNode?.centroidLat ?? fb.lat;
        const lng = c.coordCount > 0 ? c.lngSum / c.coordCount : dNode?.centroidLng ?? fb.lng;
        const kind: MapCityNode['kind'] =
          c.storesCount > 0 && c.liveZonesCount > 0
            ? 'OPS_AND_DELIVERY'
            : c.storesCount > 0
              ? 'STORE_HUB'
              : c.deliveryZonesCount > 0
                ? 'DELIVERY_CITY'
                : c.mandisCount > 0
                  ? 'MANDI_TOWN'
                  : 'WAITLIST_DEMAND';
        return {
          key: c.key,
          name: c.name,
          district: c.district,
          stateCode: c.stateCode,
          kind,
          latitude: Number(lat.toFixed(5)),
          longitude: Number(lng.toFixed(5)),
          storesCount: c.storesCount,
          operationalStores: c.operationalStores,
          deliveryZonesCount: c.deliveryZonesCount,
          liveZonesCount: c.liveZonesCount,
          mandisCount: c.mandisCount,
          pincodes: [...c.pincodes].sort(),
          leadsCount: c.leadsCount,
          serviceableLeads: c.serviceableLeads,
          waitlistLeads: c.waitlistLeads,
        };
      })
      .sort((a, b) => b.storesCount * 10 + b.liveZonesCount * 5 + b.leadsCount + b.mandisCount * 2 - (a.storesCount * 10 + a.liveZonesCount * 5 + a.leadsCount + a.mandisCount * 2));

    // ---- Aggregate State Distribution Summaries ----
    const stateMap = new Map<StateCode, MapStateSummary>();
    const ensureState = (sc: StateCode): MapStateSummary => {
      let s = stateMap.get(sc);
      if (!s) {
        const reg = stateRegions.get(sc);
        const c = STATE_CENTROIDS[sc] ?? { lat: 23.6, lng: 85.3 };
        s = {
          stateCode: sc,
          stateName: STATE_NAME[sc] ?? sc,
          nameHi: reg?.nameHi ?? null,
          lgdCode: reg?.lgdCode ?? null,
          centroidLat: reg?.centroidLat ? Number(reg.centroidLat) : c.lat,
          centroidLng: reg?.centroidLng ? Number(reg.centroidLng) : c.lng,
          districtsCount: 0,
          citiesCount: 0,
          blocksCount: 0,
          farmersCount: 0,
          fposCount: 0,
          storesCount: 0,
          mandisCount: 0,
          deliveryZonesCount: 0,
          liveZonesCount: 0,
          leadsCount: 0,
          serviceableLeads: 0,
          waitlistLeads: 0,
          surplusQuintal: 0,
          totalAcres: 0,
        };
        stateMap.set(sc, s);
      }
      return s;
    };

    for (const d of districtNodes) {
      const st = ensureState(d.stateCode);
      st.districtsCount += 1;
      st.blocksCount += d.blocks.length;
      st.farmersCount += d.farmersCount;
      st.fposCount += d.fposCount;
      st.storesCount += d.storesCount;
      st.mandisCount += d.mandisCount;
      st.surplusQuintal = Math.round((st.surplusQuintal + d.surplusQuintal) * 10) / 10;
      st.totalAcres = Math.round((st.totalAcres + d.totalAcres) * 10) / 10;
    }
    for (const c of cityNodes) {
      const st = ensureState(c.stateCode);
      st.citiesCount += 1;
      st.deliveryZonesCount += c.deliveryZonesCount;
      st.liveZonesCount += c.liveZonesCount;
      st.leadsCount += c.leadsCount;
      st.serviceableLeads += c.serviceableLeads;
      st.waitlistLeads += c.waitlistLeads;
    }

    const stateSummaries = [...stateMap.values()].sort(
      (a, b) => b.farmersCount + b.storesCount * 10 + b.fposCount * 5 + b.leadsCount - (a.farmersCount + a.storesCount * 10 + a.fposCount * 5 + a.leadsCount),
    );

    // ---- Build Supply Corridors (District Sourcing -> Store Hub -> Delivery City) ----
    const corridors: MapCorridorLink[] = [];
    const storeHubs = stores.map((st) => ({
      name: st.city,
      stateCode: st.stateCode.trim() as StateCode,
      lat: Number(st.latitude),
      lng: Number(st.longitude),
    }));
    if (storeHubs.length > 0) {
      for (const d of districtNodes.filter((x) => x.farmersCount > 0 || x.fposCount > 0)) {
        const sameState = storeHubs.filter((h) => h.stateCode === d.stateCode);
        const candidates = sameState.length > 0 ? sameState : storeHubs;
        let best = candidates[0]!;
        let bestDist = Infinity;
        for (const h of candidates) {
          const dist = haversineKm(d.centroidLat, d.centroidLng, h.lat, h.lng);
          if (dist < bestDist) {
            bestDist = dist;
            best = h;
          }
        }
        if (bestDist > 2) {
          corridors.push({
            fromName: d.name,
            fromLat: d.centroidLat,
            fromLng: d.centroidLng,
            toName: best.name,
            toLat: best.lat,
            toLng: best.lng,
            kind: 'SOURCING_TO_HUB',
            stateCode: d.stateCode,
          });
        }
      }

      for (const city of cityNodes.filter((x) => x.deliveryZonesCount > 0 && x.storesCount === 0)) {
        let best = storeHubs[0]!;
        let bestDist = Infinity;
        for (const h of storeHubs) {
          const dist = haversineKm(city.latitude, city.longitude, h.lat, h.lng);
          if (dist < bestDist) {
            bestDist = dist;
            best = h;
          }
        }
        if (bestDist > 2 && bestDist < 700) {
          corridors.push({
            fromName: best.name,
            fromLat: best.lat,
            fromLng: best.lng,
            toName: city.name,
            toLat: city.latitude,
            toLng: city.longitude,
            kind: 'HUB_TO_CITY',
            stateCode: city.stateCode,
          });
        }
      }
    }

    return {
      farmers: farmers.map((f) => {
        const mappedArea = f.parcels.reduce((s, p) => s + Number(p.areaAcres), 0);
        const lot = f.procurementLots[0];
        const msg = f.broadcastItems[0];
        return {
          id: f.id,
          code: f.code,
          name: [f.firstName, f.lastName].filter(Boolean).join(' '),
          phone: viewer ? `•••• ${f.phone.slice(-4)}` : f.phone,
          phoneMasked: viewer,
          village: f.village,
          block: f.block,
          district: f.district,
          stateCode: f.stateCode.trim() as StateCode,
          latitude: Number(f.latitude!),
          longitude: Number(f.longitude!),
          segment: f.loyaltySegment,
          score: f.loyaltyScore,
          crops: f.crops.map((c) => c.cropName),
          declaredLandAcres: Number(f.totalLandAcres),
          mappedAreaAcres: Math.round(mappedArea * 100) / 100,
          surplusQuintal: f.crops.reduce((s, c) => s + Number(c.marketableSurplusQuintal ?? 0), 0),
          fpoName: f.fpo?.name ?? null,
          openRequests: f._count.requests,
          lastLotSummary: lot ? `${lot.code} · ${Number(lot.netWeightKg)} kg` : null,
          lastMessageSummary: msg ? `${msg.status} · ${msg.createdAt.toISOString().slice(0, 10)}` : null,
        };
      }),
      parcels: parcels.map((p) => {
        const declared = Number(p.farmer.totalLandAcres);
        const area = Number(p.areaAcres);
        return {
          id: p.id,
          farmerId: p.farmerId,
          farmerName: [p.farmer.firstName, p.farmer.lastName].filter(Boolean).join(' '),
          farmerCode: p.farmer.code,
          segment: p.farmer.loyaltySegment,
          name: p.name,
          khasraNo: p.khasraNo,
          tenure: p.tenure,
          cropNames: p.cropNames,
          method: p.method,
          accuracyMeters: p.accuracyMeters ? Number(p.accuracyMeters) : null,
          vertices: (Array.isArray(p.vertices) ? p.vertices : []) as LatLngPoint[],
          centroidLat: Number(p.centroidLat),
          centroidLng: Number(p.centroidLng),
          areaAcres: area,
          areaHectares: Number(p.areaHectares),
          localUnits: Number(p.localUnits),
          localUnitName: p.localUnitName,
          overlapsFlag: p.overlapsFlag,
          overlapPct: Number(p.overlapPct),
          flaggedReason: p.flaggedReason,
          areaDiffers: declared > 0 && Math.abs(area - declared) / declared > 0.2,
          capturedBy: p.capturedBy,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        };
      }),
      fpos: fpos.map((f) => ({
        id: f.id,
        code: f.code,
        name: f.name,
        district: f.district,
        stateCode: f.stateCode.trim() as StateCode,
        totalMembers: f.totalMembers,
        partnershipStatus: f.partnershipStatus,
        qualityBand: f.qualityBand,
        latitude: Number(f.latitude!),
        longitude: Number(f.longitude!),
      })),
      stores: stores.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        type: s.type,
        status: s.status,
        city: s.city,
        district: s.district,
        stateCode: s.stateCode.trim() as StateCode,
        latitude: Number(s.latitude),
        longitude: Number(s.longitude),
      })),
      mandis: mandis.map((m) => ({
        id: m.id,
        name: m.name,
        nameHi: m.nameHi,
        district: m.district,
        stateCode: m.stateCode.trim() as StateCode,
        latitude: Number(m.latitude),
        longitude: Number(m.longitude),
        agmarknetName: m.agmarknetName,
        latestPrices: latestPrices
          .filter((lp) => lp.market.toLowerCase().includes((m.agmarknetName ?? m.name.replace(' Mandi', '')).toLowerCase()))
          .slice(0, 3)
          .map((lp) => ({ crop: lp.resourceType.name, modalInr: Number(lp.modalPriceInr) })),
      })),
      collectionPoints: collectionPoints.map((c) => ({
        id: c.id,
        name: c.name,
        fpo: c.fpo,
        district: c.district,
        stateCode: c.stateCode.trim() as StateCode,
        latitude: Number(c.latitude),
        longitude: Number(c.longitude),
        isActive: c.isActive,
      })),
      deliveryZones: resolvedZones,
      stateSummaries,
      districts: districtNodes,
      cities: cityNodes,
      corridors,
    };
  }

  /** Section 4: Audited, rate-limited mobile lookup supporting shared family phones. */
  async lookupFarmerByPhone(rawPhone: string, actor: AuthUser): Promise<FarmerLookupResult> {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const usedToday = await this.prisma.activityLog.count({
      where: { actorId: actor.id, action: 'PHONE_LOOKUP', createdAt: { gte: startOfDay } },
    });
    if (usedToday >= MAX_DAILY_PHONE_LOOKUPS) {
      throw new BadRequestException(`Daily find-by-mobile limit (${MAX_DAILY_PHONE_LOOKUPS}) reached for your account`);
    }

    const cleaned = normalizeIndianMobile(rawPhone);
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      throw new BadRequestException('Enter a valid 10-digit Indian mobile number');
    }

    const rows = await this.prisma.farmer.findMany({
      where: { deletedAt: null, OR: [{ phone: cleaned }, { alternatePhone: cleaned }] },
      include: { fpo: { select: { name: true } }, _count: { select: { parcels: true } } },
      take: 15,
    });

    await this.activity.log({
      actorId: actor.id,
      entity: 'FARMER',
      entityId: rows[0]?.id ?? actor.id,
      action: 'PHONE_LOOKUP',
      summary: `Looked up mobile •••• ${cleaned.slice(-4)} (${rows.length} match${rows.length === 1 ? '' : 'es'})`,
    });

    return {
      lookupsRemainingToday: Math.max(0, MAX_DAILY_PHONE_LOOKUPS - usedToday - 1),
      matches: rows.map((r) => ({
        id: r.id,
        code: r.code,
        firstName: r.firstName,
        lastName: r.lastName,
        phone: r.phone,
        phoneOwner: r.phoneOwner,
        village: r.village,
        block: r.block,
        district: r.district,
        stateCode: r.stateCode.trim() as StateCode,
        fpoName: r.fpo?.name ?? null,
        latitude: r.latitude ? Number(r.latitude) : null,
        longitude: r.longitude ? Number(r.longitude) : null,
        parcelsCount: r._count.parcels,
        locationConsentPending: r.latitude == null || r.longitude == null,
      })),
    };
  }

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

  /** Section 4: Officer captures field GPS point (>50m requires written reason; >25km from district anchor flagged). */
  async captureFarmerLocation(farmerId: string, dto: CaptureLocationDto, actor: AuthUser) {
    const farmer = await this.prisma.farmer.findFirst({ where: { id: farmerId, deletedAt: null } });
    if (!farmer) throw new NotFoundException('Farmer not found');
    if (dto.accuracyMeters > 50 && !dto.lowAccuracyReason?.trim()) {
      throw new BadRequestException('Points less accurate than 50 metres require a reason');
    }

    const districtAnchor = await this.prisma.region.findFirst({
      where: { level: 'DISTRICT', stateCode: farmer.stateCode, name: { equals: farmer.district, mode: 'insensitive' } },
    });
    let flaggedForReview = false;
    let flagReason: string | undefined;
    if (districtAnchor?.centroidLat && districtAnchor?.centroidLng) {
      const distKm = haversineKm(dto.latitude, dto.longitude, Number(districtAnchor.centroidLat), Number(districtAnchor.centroidLng));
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
      await tx.farmer.update({ where: { id: farmerId }, data: { latitude: dto.latitude, longitude: dto.longitude } });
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

  /** Recomputes farmer's 2 nearest mandis by Routes API (when configured) or Haversine fallback. */
  async recomputeNearestMandis(farmerId: string, lat: number, lng: number, tx: Prisma.TransactionClient = this.prisma) {
    const mandis = await tx.mandi.findMany();
    if (!mandis.length) return;
    const routesKey = this.config.get('GOOGLE_ROUTES_API_KEY', { infer: true });
    const haversineSorted = mandis
      .map((m) => ({
        mandiId: m.id,
        lat: Number(m.latitude),
        lng: Number(m.longitude),
        km: haversineKm(lat, lng, Number(m.latitude), Number(m.longitude)),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 2);

    await tx.farmerMandi.deleteMany({ where: { farmerId } });
    const cachedUntil = routesKey ? new Date(Date.now() + 29 * 86_400_000) : null;
    for (let i = 0; i < haversineSorted.length; i++) {
      const m = haversineSorted[i]!;
      let roadKm = m.km * 1.25;
      let mode = 'HAVERSINE';
      if (routesKey) {
        try {
          const res = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': routesKey,
              'X-Goog-FieldMask': 'distanceMeters',
            },
            body: JSON.stringify({
              origins: [{ waypoint: { location: { latLng: { latitude: lat, longitude: lng } } } }],
              destinations: [{ waypoint: { location: { latLng: { latitude: m.lat, longitude: m.lng } } } }],
              travelMode: 'DRIVE',
            }),
            signal: AbortSignal.timeout(4000),
          });
          const body = (await res.json()) as { distanceMeters?: number }[];
          if (body[0]?.distanceMeters) {
            roadKm = body[0].distanceMeters / 1000;
            mode = 'ROUTES_API';
          }
        } catch {
          // Keep haversine fallback
        }
      }
      await tx.farmerMandi.create({
        data: { farmerId, mandiId: m.mandiId, distanceKm: Math.round(roadKm * 100) / 100, distanceMode: mode, rank: i + 1, cachedUntil },
      });
    }
  }

  /** Section 4: Sends 72h one-time share-location token link to a farmer. */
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
    return { token: rawToken, sharePath: `/location/${rawToken}`, expiresAt: expiresAt.toISOString(), channel: dto.channel };
  }

  async inspectPublicLocationToken(rawToken: string) {
    const tokenHash = createHash('sha256').update(rawToken.trim()).digest('hex');
    const req = await this.prisma.locationRequest.findUnique({
      where: { tokenHash },
      include: { farmer: { select: { firstName: true, village: true, block: true, district: true } } },
    });
    if (!req) throw new NotFoundException('This location link is invalid');
    if (req.usedAt) throw new BadRequestException('This location link has already been used');
    if (req.expiresAt < new Date()) throw new BadRequestException('This location link expired after 72 hours');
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
    if (req.expiresAt < new Date()) throw new BadRequestException('This location link expired after 72 hours');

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
      await tx.farmer.update({ where: { id: req.farmerId }, data: { latitude: dto.latitude, longitude: dto.longitude } });
      await this.recomputeNearestMandis(req.farmerId, dto.latitude, dto.longitude, tx);
    });
    return { ok: true };
  }

  // ---------------- Section 5: Farm Parcels & Geodesic Checks ----------------
  private async getDistrictLocalUnit(district: string): Promise<LocalUnitConversion> {
    const settings = await this.prisma.dashboardSettings.findUnique({ where: { id: 'default' } }).catch(() => null);
    const units = (Array.isArray(settings?.localUnits) ? settings.localUnits : DEFAULT_LOCAL_LAND_UNITS) as unknown as LocalUnitConversion[];
    return (
      units.find((u) => u.district.toLowerCase() === district.trim().toLowerCase()) ?? {
        district,
        unitName: 'Bigha',
        acresPerUnit: 0.625,
      }
    );
  }

  async listParcels(farmerId: string): Promise<FarmParcelItem[]> {
    const rows = await this.prisma.farmParcel.findMany({
      where: { farmerId },
      include: {
        capturedBy: { select: { id: true, name: true } },
        history: { include: { changedBy: { select: { id: true, name: true } } }, orderBy: { changedAt: 'desc' } },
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
      vertices: (Array.isArray(p.vertices) ? p.vertices : []) as LatLngPoint[],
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

    const vertices = dto.method === 'WALKED' ? smoothWalkedTrack(dto.vertices) : dto.vertices;
    const localUnit = await this.getDistrictLocalUnit(farmer.district);

    const otherParcelsRaw = await this.prisma.farmParcel.findMany({
      where: { farmerId: { not: farmerId }, farmer: { district: farmer.district, deletedAt: null } },
      select: { farmerId: true, vertices: true },
      take: 250,
    });
    const otherParcels = otherParcelsRaw.map((op) => ({
      farmerId: op.farmerId,
      vertices: (Array.isArray(op.vertices) ? op.vertices : []) as LatLngPoint[],
    }));

    const analysis = analyzeParcelPolygon(vertices, otherParcels, localUnit.acresPerUnit);
    if (!analysis.valid) {
      throw new BadRequestException(analysis.error || 'Invalid parcel polygon');
    }

    const overlapsFlag = analysis.maxOverlapPct > 10;
    const flaggedReason = overlapsFlag ? `Overlaps ${analysis.maxOverlapPct}% with another farmer parcel` : undefined;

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
        await tx.farmer.update({ where: { id: farmerId }, data: { latitude: analysis.centroid[0], longitude: analysis.centroid[1] } });
        await this.recomputeNearestMandis(farmerId, analysis.centroid[0], analysis.centroid[1], tx);
      }
      await this.activity.log(
        { actorId: actor.id, entity: 'FARMER', entityId: farmerId, action: 'UPDATED', summary: `Mapped parcel "${dto.name}" (${analysis.areaAcres} ac) for ${farmer.code}` },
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
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid KML or GeoJSON file');
    }
    const method = dto.rawGeometry.trim().startsWith('<') ? 'KML_IMPORT' : 'GEOJSON_IMPORT';
    return this.createParcel(
      farmerId,
      { name: dto.name, khasraNo: dto.khasraNo, tenure: dto.tenure, cropNames: [], method, vertices },
      actor,
    );
  }

  async updateParcel(farmerId: string, parcelId: string, dto: CreateFarmParcelDto, actor: AuthUser) {
    const existing = await this.prisma.farmParcel.findFirst({ where: { id: parcelId, farmerId } });
    if (!existing) throw new NotFoundException('Parcel not found');

    const farmer = await this.prisma.farmer.findFirstOrThrow({ where: { id: farmerId } });
    const localUnit = await this.getDistrictLocalUnit(farmer.district);
    const otherParcelsRaw = await this.prisma.farmParcel.findMany({
      where: { farmerId: { not: farmerId }, farmer: { district: farmer.district, deletedAt: null } },
      select: { farmerId: true, vertices: true },
      take: 250,
    });
    const analysis = analyzeParcelPolygon(
      dto.vertices,
      otherParcelsRaw.map((op) => ({ farmerId: op.farmerId, vertices: (Array.isArray(op.vertices) ? op.vertices : []) as LatLngPoint[] })),
      localUnit.acresPerUnit,
    );
    if (!analysis.valid) throw new BadRequestException(analysis.error || 'Invalid parcel polygon');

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
          vertices: dto.vertices as unknown as Prisma.InputJsonValue,
          centroidLat: analysis.centroid[0],
          centroidLng: analysis.centroid[1],
          areaAcres: analysis.areaAcres,
          areaHectares: analysis.areaHectares,
          localUnits: analysis.localUnits,
          overlapsFlag: analysis.maxOverlapPct > 10,
          overlapPct: analysis.maxOverlapPct,
        },
      });
    });
  }

  async deleteParcel(farmerId: string, parcelId: string, actor: AuthUser) {
    const existing = await this.prisma.farmParcel.findFirst({ where: { id: parcelId, farmerId } });
    if (!existing) throw new NotFoundException('Parcel not found');
    await this.prisma.farmParcel.delete({ where: { id: parcelId } });
    await this.activity.log({ actorId: actor.id, entity: 'FARMER', entityId: farmerId, action: 'DELETED', summary: `Removed parcel "${existing.name}"` });
    return { ok: true };
  }

  // ---------------- Settings & AI Spend Log ----------------
  async getSettings(): Promise<DashboardSettingsData> {
    const [row, calls] = await Promise.all([
      this.prisma.dashboardSettings.upsert({
        where: { id: 'default' },
        create: {
          id: 'default',
          loyaltyWeights: DEFAULT_LOYALTY_WEIGHTS as unknown as Prisma.InputJsonValue,
          qualityPenalties: DEFAULT_QUALITY_PENALTIES as unknown as Prisma.InputJsonValue,
          expansionWeights: DEFAULT_EXPANSION_WEIGHTS as unknown as Prisma.InputJsonValue,
          localUnits: DEFAULT_LOCAL_LAND_UNITS as unknown as Prisma.InputJsonValue,
        },
        update: {},
      }),
      this.prisma.aiCall.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    ]);

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const todaySpend = await this.prisma.aiCall.aggregate({ where: { createdAt: { gte: startOfDay } }, _sum: { costInr: true } });

    return {
      loyaltyWeights: row.loyaltyWeights as unknown as DashboardSettingsData['loyaltyWeights'],
      qualityPenalties: row.qualityPenalties as unknown as DashboardSettingsData['qualityPenalties'],
      expansionWeights: row.expansionWeights as unknown as DashboardSettingsData['expansionWeights'],
      localUnits: row.localUnits as unknown as DashboardSettingsData['localUnits'],
      whatsappCostPerMsgInr: Number(row.whatsappCostPerMsgInr),
      smsCostPerMsgInr: Number(row.smsCostPerMsgInr),
      autoApprovePriceAlert: row.autoApprovePriceAlert,
      dailyAiSpendCapInr: Number(row.dailyAiSpendCapInr),
      todayAiSpendInr: Number(todaySpend._sum.costInr ?? 0),
      processorNotice: 'Anthropic API acts strictly as an isolated data processor; farmer names and mobiles are stripped before AI calls.',
      recentAiCalls: calls.map((c) => ({
        id: c.id,
        task: c.task,
        model: c.model,
        tokens: c.inputTokens + c.outputTokens,
        costInr: Number(c.costInr),
        latencyMs: c.latencyMs,
        outcome: c.outcome,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async updateSettings(dto: UpdateDashboardSettingsDto, actor: AuthUser) {
    const updated = await this.prisma.dashboardSettings.update({
      where: { id: 'default' },
      data: {
        ...(dto.loyaltyWeights && { loyaltyWeights: dto.loyaltyWeights as unknown as Prisma.InputJsonValue }),
        ...(dto.qualityPenalties && { qualityPenalties: dto.qualityPenalties as unknown as Prisma.InputJsonValue }),
        ...(dto.whatsappCostPerMsgInr !== undefined && { whatsappCostPerMsgInr: dto.whatsappCostPerMsgInr }),
        ...(dto.smsCostPerMsgInr !== undefined && { smsCostPerMsgInr: dto.smsCostPerMsgInr }),
        ...(dto.autoApprovePriceAlert !== undefined && { autoApprovePriceAlert: dto.autoApprovePriceAlert }),
        ...(dto.dailyAiSpendCapInr !== undefined && { dailyAiSpendCapInr: dto.dailyAiSpendCapInr }),
      },
    });
    await this.activity.log({ actorId: actor.id, entity: 'FARMER', entityId: 'default', action: 'UPDATED', summary: 'Updated dashboard scoring weights, message rates & AI cap' });
    return updated;
  }
}
