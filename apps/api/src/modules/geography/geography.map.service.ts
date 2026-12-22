import { Injectable } from '@nestjs/common';
import {
  LatLngPolygonJsonSchema,
  STATE_CENTROIDS,
  STATE_NAME,
  haversineKm,
  type MapCityNode,
  type MapCorridorLink,
  type MapDistrictNode,
  type MapFeaturesResponse,
  type MapStateSummary,
  type StateCode,
} from '@agahani/shared';
import type { AuthUser } from '../../core/security/decorators/current-user.decorator';
import {
  CITY_COORDS,
  PINCODE_FALLBACKS,
  inferCoordsForLocation,
  resolveStateCode,
} from './geo-coords';
import type { MapFeaturesQueryDto } from './geography.dto';
import { GeographyMapRepository } from './geography.map.repository';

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

/** Hierarchical State -> District -> City -> Parcel map aggregation service. */
@Injectable()
export class GeographyMapService {
  constructor(private readonly repo: GeographyMapRepository) {}

  async getMapFeatures(q: MapFeaturesQueryDto, actor: AuthUser): Promise<MapFeaturesResponse> {
    const viewer = actor.role === 'VIEWER';
    const raw = await this.repo.fetchMapLayerData(q, actor);
    const {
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
    } = raw;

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

    const stateRegions = new Map(
      regions.filter((r) => r.level === 'STATE').map((r) => [r.stateCode.trim() as StateCode, r]),
    );
    const districtRegions = new Map<string, (typeof regions)[number]>();
    for (const r of regions.filter((x) => x.level === 'DISTRICT')) {
      districtRegions.set(`${r.stateCode.trim()}:${r.name.trim().toLowerCase()}`, r);
    }

    const districtAccs = new Map<string, DistrictAcc>();
    const ensureDistrict = (sc: StateCode, districtRaw: string): DistrictAcc => {
      const cleanName = districtRaw.trim() || 'General';
      const key = `${sc}:${cleanName.toLowerCase()}`;
      let acc = districtAccs.get(key);
      if (!acc) {
        const reg = districtRegions.get(key);
        const fb = inferCoordsForLocation(cleanName, cleanName, sc);
        const lat = reg?.centroidLat ? Number(reg.centroidLat) : fb.lat;
        const lng = reg?.centroidLng ? Number(reg.centroidLng) : fb.lng;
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

    const districtById = new Map(
      regions.filter((r) => r.level === 'DISTRICT').map((r) => [r.id, r]),
    );
    for (const blk of regions.filter((r) => r.level === 'BLOCK')) {
      const parentDist = blk.parentId ? districtById.get(blk.parentId) : undefined;
      const sc = blk.stateCode.trim() as StateCode;
      if (q.stateCode && sc !== q.stateCode) continue;
      if (parentDist) {
        if (q.district && parentDist.name.toLowerCase() !== q.district.trim().toLowerCase())
          continue;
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
      const cityName =
        l.city?.trim() ||
        fallbackInfo?.city ||
        l.locality?.trim() ||
        `Pin ${l.pincode.slice(0, 3)}`;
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
      ensureDistrict(sc, c.district).leadsCount += 1;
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
      .sort(
        (a, b) =>
          b.farmersCount +
          b.storesCount * 5 +
          b.leadsCount -
          (a.farmersCount + a.storesCount * 5 + a.leadsCount),
      );

    const districtCoordMap = new Map(
      districtNodes.map((d) => [`${d.stateCode}:${d.name.toLowerCase()}`, d]),
    );

    const cityNodes: MapCityNode[] = [...cityAccs.values()]
      .map((c) => {
        const dNode = districtCoordMap.get(`${c.stateCode}:${c.district.toLowerCase()}`);
        const fb = inferCoordsForLocation(c.name, c.district, c.stateCode);
        const lat = c.coordCount > 0 ? c.latSum / c.coordCount : (dNode?.centroidLat ?? fb.lat);
        const lng = c.coordCount > 0 ? c.lngSum / c.coordCount : (dNode?.centroidLng ?? fb.lng);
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
      .sort(
        (a, b) =>
          b.storesCount * 10 +
          b.liveZonesCount * 5 +
          b.leadsCount +
          b.mandisCount * 2 -
          (a.storesCount * 10 + a.liveZonesCount * 5 + a.leadsCount + a.mandisCount * 2),
      );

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
      (a, b) =>
        b.farmersCount +
        b.storesCount * 10 +
        b.fposCount * 5 +
        b.leadsCount -
        (a.farmersCount + a.storesCount * 10 + a.fposCount * 5 + a.leadsCount),
    );

    const corridors = this.buildSupplyCorridors(stores, districtNodes, cityNodes);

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
          lastMessageSummary: msg
            ? `${msg.status} · ${msg.createdAt.toISOString().slice(0, 10)}`
            : null,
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
          vertices: LatLngPolygonJsonSchema.parse(p.vertices),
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
          .filter((lp) =>
            lp.market
              .toLowerCase()
              .includes((m.agmarknetName ?? m.name.replace(' Mandi', '')).toLowerCase()),
          )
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

  private buildSupplyCorridors(
    stores: { city: string; stateCode: string; latitude: unknown; longitude: unknown }[],
    districtNodes: MapDistrictNode[],
    cityNodes: MapCityNode[],
  ): MapCorridorLink[] {
    const corridors: MapCorridorLink[] = [];
    const storeHubs = stores.map((st) => ({
      name: st.city,
      stateCode: st.stateCode.trim() as StateCode,
      lat: Number(st.latitude),
      lng: Number(st.longitude),
    }));
    if (!storeHubs.length) return corridors;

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

    return corridors;
  }
}
