import type { StateCode } from '../constants/indian-states';
import type {
  ExpansionWeightsConfig,
  LocalUnitConversion,
  LoyaltyWeightsConfig,
  QualityPenaltiesConfig,
  ScoredExpansionPlace,
} from '../constants/scoring';
import type {
  AiTaskType,
  DeliveryZoneStatus,
  FarmerLocationType,
  FpoQualityBand,
  LocationCaptureSource,
  LoyaltySegment,
  ParcelMethod,
  ParcelTenure,
  PartnershipStatus,
  RegionLevel,
  StoreStatus,
  StoreType,
  WhereNextMode,
} from '../enums';
import type { LatLngPoint } from '../utils/geo';
import type { Ref } from './common';

export interface RegionItem {
  id: string;
  level: RegionLevel;
  name: string;
  nameHi: string | null;
  lgdCode: string;
  stateCode: StateCode;
  parentId: string | null;
  centroidLat: number | null;
  centroidLng: number | null;
}

export interface MandiItem {
  id: string;
  name: string;
  nameHi: string | null;
  district: string;
  stateCode: StateCode;
  latitude: number;
  longitude: number;
  agmarknetName: string | null;
}

export interface CollectionPointItem {
  id: string;
  name: string;
  fpo: Ref | null;
  district: string;
  stateCode: StateCode;
  latitude: number;
  longitude: number;
  isActive: boolean;
}

export interface FarmerLocationItem {
  id: string;
  type: FarmerLocationType;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  source: LocationCaptureSource;
  lowAccuracyReason: string | null;
  photoUrl: string | null;
  consentAt: string;
  verifiedAt: string | null;
  flaggedForReview: boolean;
  flagReason: string | null;
}

export interface FarmParcelItem {
  id: string;
  farmerId: string;
  name: string;
  khasraNo: string | null;
  tenure: ParcelTenure;
  cropNames: string[];
  method: ParcelMethod;
  accuracyMeters: number | null;
  vertices: LatLngPoint[];
  centroidLat: number;
  centroidLng: number;
  areaAcres: number;
  areaHectares: number;
  localUnits: number;
  localUnitName: string;
  overlapsFlag: boolean;
  overlapPct: number;
  flaggedReason: string | null;
  capturedBy: Ref | null;
  createdAt: string;
  updatedAt: string;
  history?: {
    id: string;
    areaAcres: number;
    changedBy: Ref | null;
    reason: string | null;
    changedAt: string;
  }[];
}

export interface MapFarmerFeature {
  id: string;
  code: string;
  name: string;
  phone: string;
  phoneMasked: boolean;
  village: string;
  block: string;
  district: string;
  stateCode: StateCode;
  latitude: number;
  longitude: number;
  segment: LoyaltySegment;
  score: number | null;
  crops: string[];
  declaredLandAcres: number;
  mappedAreaAcres: number;
  surplusQuintal: number;
  fpoName: string | null;
  openRequests: number;
  lastLotSummary: string | null;
  lastMessageSummary: string | null;
}

export interface MapStateSummary {
  stateCode: StateCode;
  stateName: string;
  nameHi?: string | null;
  lgdCode?: string | null;
  centroidLat: number;
  centroidLng: number;
  districtsCount: number;
  citiesCount: number;
  blocksCount: number;
  farmersCount: number;
  fposCount: number;
  storesCount: number;
  mandisCount: number;
  deliveryZonesCount: number;
  liveZonesCount: number;
  leadsCount: number;
  serviceableLeads: number;
  waitlistLeads: number;
  surplusQuintal: number;
  totalAcres: number;
}

export interface MapDistrictNode {
  key: string;
  name: string;
  nameHi?: string | null;
  stateCode: StateCode;
  lgdCode?: string | null;
  centroidLat: number;
  centroidLng: number;
  blocks: string[];
  cities: string[];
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

export interface MapCityNode {
  key: string;
  name: string;
  district: string;
  stateCode: StateCode;
  kind: 'OPS_AND_DELIVERY' | 'STORE_HUB' | 'DELIVERY_CITY' | 'MANDI_TOWN' | 'WAITLIST_DEMAND';
  latitude: number;
  longitude: number;
  storesCount: number;
  operationalStores: number;
  deliveryZonesCount: number;
  liveZonesCount: number;
  mandisCount: number;
  pincodes: string[];
  leadsCount: number;
  serviceableLeads: number;
  waitlistLeads: number;
}

export interface MapCorridorLink {
  fromName: string;
  fromLat: number;
  fromLng: number;
  toName: string;
  toLat: number;
  toLng: number;
  kind: 'SOURCING_TO_HUB' | 'HUB_TO_CITY';
  stateCode: StateCode;
}

export interface MapFeaturesResponse {
  farmers: MapFarmerFeature[];
  parcels: (FarmParcelItem & {
    farmerName: string;
    farmerCode: string;
    segment: LoyaltySegment;
    areaDiffers: boolean;
  })[];
  fpos: {
    id: string;
    code: string;
    name: string;
    district: string;
    stateCode: StateCode;
    totalMembers: number;
    partnershipStatus: PartnershipStatus;
    qualityBand: FpoQualityBand;
    latitude: number;
    longitude: number;
  }[];
  stores: {
    id: string;
    code: string;
    name: string;
    type: StoreType;
    status: StoreStatus;
    city: string;
    district: string;
    stateCode: StateCode;
    latitude: number;
    longitude: number;
  }[];
  mandis: (MandiItem & { latestPrices: { crop: string; modalInr: number }[] })[];
  collectionPoints: CollectionPointItem[];
  deliveryZones: {
    pincode: string;
    locality: string;
    city: string;
    stateCode: StateCode;
    status: DeliveryZoneStatus;
    latitude: number;
    longitude: number;
  }[];
  stateSummaries: MapStateSummary[];
  districts: MapDistrictNode[];
  cities: MapCityNode[];
  corridors: MapCorridorLink[];
}

export interface WhereNextResponse {
  mode: WhereNextMode;
  weights: Record<string, number>;
  places: ScoredExpansionPlace[];
  scenarios: { id: string; name: string; mode: WhereNextMode; weights: Record<string, number> }[];
}

export interface DashboardSettingsData {
  loyaltyWeights: LoyaltyWeightsConfig;
  qualityPenalties: QualityPenaltiesConfig;
  expansionWeights: ExpansionWeightsConfig;
  localUnits: LocalUnitConversion[];
  whatsappCostPerMsgInr: number;
  smsCostPerMsgInr: number;
  autoApprovePriceAlert: boolean;
  dailyAiSpendCapInr: number;
  todayAiSpendInr: number;
  processorNotice: string;
  recentAiCalls: {
    id: string;
    task: AiTaskType;
    model: string;
    tokens: number;
    costInr: number;
    latencyMs: number;
    outcome: string;
    createdAt: string;
  }[];
}
