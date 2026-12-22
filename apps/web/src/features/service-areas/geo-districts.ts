import { haversineKm as sharedHaversineKm } from '@agahani/shared';

export {
  BIHAR_JHARKHAND_DISTRICTS,
  DISTRICT_GEO_MAP,
  JAMSHEDPUR_HUB,
  MAJOR_RIVERS,
  buildVoronoiCells,
  lookupDistrictGeo,
  type DistrictGeoPoint,
} from '@agahani/shared';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round(sharedHaversineKm(lat1, lng1, lat2, lng2));
}
