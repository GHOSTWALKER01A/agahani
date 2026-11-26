/**
 * Response shapes returned by the API (after JSON serialisation: Dates become ISO strings,
 * Prisma Decimals become numbers via the API's DecimalInterceptor).
 */
import type {
  AiTaskType, AssistanceNature, AssistanceStatus, AssistanceType, BroadcastChannel, BroadcastStatus,
  DocumentReviewStatus, FarmerLocationType, FarmerStatus, FpoQualityBand, Gender, GiIndication,
  LandholdingClass, LocationCaptureSource, LoyaltySegment, ParcelMethod, ParcelTenure,
  PartnershipStatus, PhoneOwner, PriceSource, Priority, QualitySeverity, RegionLevel, RepaymentStatus,
  RequestCategory, RequestEventType, RequestKind, RequestStatus, ResourceStage, Role,
  StockMovementType, StoreStatus, StoreType, SupportNeedLevel, Unit, WhereNextMode,
} from './enums';
import type { StateCode } from './constants/indian-states';
import type { CreateFarmerData, FarmerCropData } from './schemas/farmer';
import type { CreateFpoData } from './schemas/fpo';
import type { StockHealth } from './constants/rules';
import type {
  ExpansionWeightsConfig,
  LocalUnitConversion,
  LoyaltyScorePart,
  LoyaltyWeightsConfig,
  QualityPenaltiesConfig,
  ScoredExpansionPlace,
} from './constants/scoring';
import type { LatLngPoint } from './utils/geo';

export type Serialized<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

export interface Ref { id: string; name: string }

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
}

export interface UserSummary extends SessionUser {
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

// ---------- Farmers ----------
export interface FarmerListItem {
  id: string;
  code: string;
  firstName: string;
  lastName: string | null;
  phone: string;
  phoneOwner?: PhoneOwner;
  gender: Gender;
  village: string;
  block: string;
  district: string;
  stateCode: StateCode;
  totalLandAcres: number;
  landholdingClass: LandholdingClass;
  status: FarmerStatus;
  loyaltySegment?: LoyaltySegment;
  loyaltyScore?: number | null;
  supportNeed?: SupportNeedLevel | null;
  giAuthorisedUser: boolean;
  createdAt: string;
  fpo: Ref | null;
  _count: { requests: number; assistance: number };
}

export interface FarmerCrop extends Serialized<FarmerCropData> {
  id: string;
  resourceType: { id: string; code: string; name: string } | null;
}

export type FarmerDetail = Omit<Serialized<CreateFarmerData>, 'bankAccountNumber' | 'consentGiven' | 'crops'> & {
  id: string;
  code: string;
  landholdingClass: LandholdingClass;
  bankAccountLast4: string | null;
  consentAt: string;
  createdAt: string;
  updatedAt: string;
  crops: FarmerCrop[];
  fpo: Ref | null;
  onboardedBy: Ref | null;
  recentRequests: RequestListItem[];
  recentAssistance: AssistanceListItem[];
  totals: { assistanceValueInr: number; farmerBenefitInr: number; outstandingInr: number; openRequests: number };
};

// ---------- FPOs ----------
export interface FpoListItem {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  legalForm: string;
  block: string;
  district: string;
  stateCode: StateCode;
  totalMembers: number;
  womenMembers: number | null;
  chairpersonName: string;
  chairpersonPhone: string;
  primaryCommodities: string[];
  partnershipStatus: PartnershipStatus;
  giAuthorisedUser: boolean;
  qualityRating: number | null;
  qualityBand?: FpoQualityBand;
  qualityScore?: number | null;
  documentUnderReview?: boolean;
  createdAt: string;
  _count: { farmers: number; requests: number };
}

export type FpoDetail = Omit<Serialized<CreateFpoData>, 'bankAccountNumber' | 'resourceTypeIds'> & {
  id: string;
  code: string;
  bankAccountLast4: string | null;
  qualityBand?: FpoQualityBand;
  qualityScore?: number | null;
  documentUnderReview?: boolean;
  createdAt: string;
  updatedAt: string;
  resourceTypes: { id: string; code: string; name: string }[];
  relationshipManager: Ref | null;
  farmers: Pick<FarmerListItem, 'id' | 'code' | 'firstName' | 'lastName' | 'village' | 'totalLandAcres' | 'status'>[];
  totals: { linkedFarmers: number; openRequests: number; assistanceValueInr: number; suppliedQuantityKg: number };
};

// ---------- Requests ----------
export interface RequestListItem {
  id: string;
  ticketNo: string;
  kind: RequestKind;
  category: RequestCategory;
  title: string;
  priority: Priority;
  status: RequestStatus;
  channel: string;
  quantity: number | null;
  unit: Unit | null;
  estimatedValueInr: number | null;
  neededBy: string | null;
  slaDueAt: string;
  resolvedAt: string | null;
  createdAt: string;
  farmer: { id: string; code: string; firstName: string; lastName: string | null; village: string; district: string; stateCode: StateCode; phone: string } | null;
  fpo: Ref | null;
  assignedTo: Ref | null;
  resourceType: { id: string; code: string; name: string } | null;
}

export interface RequestEvent {
  id: string;
  type: RequestEventType;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus | null;
  body: string | null;
  createdAt: string;
  actor: Ref | null;
}

export interface RequestDetail extends RequestListItem {
  description: string;
  attachments: string[];
  resolutionNote: string | null;
  events: RequestEvent[];
  assistance: AssistanceListItem[];
  createdBy: Ref | null;
}

// ---------- Assistance ----------
export interface AssistanceListItem {
  id: string;
  code: string;
  nature: AssistanceNature;
  type: AssistanceType;
  title: string;
  quantity: number | null;
  unit: Unit | null;
  amountInr: number | null;
  farmerBenefitInr: number | null;
  beneficiaryCount: number;
  isRepayable: boolean;
  amountRepaidInr: number;
  repaymentStatus: RepaymentStatus;
  repaymentDueDate: string | null;
  status: AssistanceStatus;
  deliveredOn: string | null;
  createdAt: string;
  farmer: { id: string; code: string; firstName: string; lastName: string | null; village: string; stateCode: StateCode } | null;
  fpo: Ref | null;
  request: { id: string; ticketNo: string } | null;
  resourceType: { id: string; code: string; name: string } | null;
}

export interface AssistanceRepayment {
  id: string;
  amountInr: number;
  paidOn: string;
  mode: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface AssistanceDetail extends AssistanceListItem {
  description: string | null;
  interestRatePct: number | null;
  season: string | null;
  fundingSource: string | null;
  evidenceUrls: string[];
  notes: string | null;
  repayments: AssistanceRepayment[];
  recordedBy: Ref | null;
  verifiedBy: Ref | null;
  verifiedAt: string | null;
}

export interface AssistanceSummary {
  totals: {
    records: number;
    economicInr: number;
    inKindValueInr: number;
    serviceCount: number;
    farmerBenefitInr: number;
    farmersHelped: number;
    fposHelped: number;
    repayableInr: number;
    repaidInr: number;
    outstandingInr: number;
    overdueInr: number;
  };
  byType: { type: AssistanceType; nature: AssistanceNature; count: number; amountInr: number }[];
  byMonth: { month: string; IN_KIND: number; ECONOMIC: number; SERVICE: number }[];
  byState: { stateCode: StateCode; count: number; amountInr: number }[];
}

// ---------- Resources ----------
export interface ProductItem {
  id: string;
  name: string;
  nameHi: string | null;
  slug: string;
  description: string | null;
  hsnCode: string | null;
  gstRatePct: number | null;
  sortOrder: number;
  isActive: boolean;
  _count?: { resourceTypes: number };
}

export interface LatestPrice {
  modalPriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
  market: string;
  stateCode: StateCode;
  priceDate: string;
  source: PriceSource;
  previousModalPriceInr: number | null;
  changePct: number | null;
}

export interface ResourceTypeItem {
  id: string;
  code: string;
  name: string;
  nameHi: string | null;
  variety: string | null;
  grade: string | null;
  stage: ResourceStage;
  unit: Unit;
  packSizeKg: number | null;
  currentStock: number;
  requiredQuantity: number;
  reorderLevel: number;
  shortfall: number;
  coveragePct: number;
  health: StockHealth;
  avgCostInr: number | null;
  standardCostInr: number | null;
  sellingPriceInr: number | null;
  shelfLifeDays: number | null;
  giIndication: GiIndication;
  qualitySpec: string | null;
  agmarknetCommodity: string | null;
  agmarknetVariety: string | null;
  isActive: boolean;
  product: { id: string; name: string; nameHi: string | null; sortOrder: number };
  latestPrice: LatestPrice | null;
  lastMovementAt: string | null;
}

export interface ResourceSummary {
  typeCount: number;
  stockValueInr: number;
  shortfallTypes: number;
  outOfStock: number;
  critical: number;
}

export interface StockMovementItem {
  id: string;
  type: StockMovementType;
  quantity: number;
  signedQuantity: number;
  balanceAfter: number;
  unitCostInr: number | null;
  batchCode: string | null;
  millingDate: string | null;
  harvestSeason: string | null;
  reference: string | null;
  notes: string | null;
  occurredAt: string;
  resourceType: { id: string; code: string; name: string; unit: Unit };
  store: Ref | null;
  sourceFarmer: { id: string; code: string; firstName: string; lastName: string | null } | null;
  sourceFpo: Ref | null;
  recordedBy: Ref | null;
}

export interface MarketPriceItem {
  id: string;
  market: string;
  district: string | null;
  stateCode: StateCode;
  minPriceInr: number;
  maxPriceInr: number;
  modalPriceInr: number;
  priceDate: string;
  source: PriceSource;
  notes: string | null;
  resourceType: { id: string; code: string; name: string; unit: Unit; product: { name: string } };
}

export interface MarketBoardRow {
  resourceType: { id: string; code: string; name: string; variety: string | null; stage: ResourceStage; unit: Unit; product: { name: string } };
  latest: LatestPrice | null;
  ourAvgCostPerQuintal: number | null;
  history: { priceDate: string; modalPriceInr: number }[];
}

// ---------- Stores ----------
export interface StoreItem {
  id: string;
  code: string;
  name: string;
  type: StoreType;
  status: StoreStatus;
  addressLine: string;
  locality: string | null;
  city: string;
  district: string;
  stateCode: StateCode;
  pincode: string | null;
  latitude: number;
  longitude: number;
  openedOn: string | null;
  managerName: string | null;
  managerPhone: string | null;
  areaSqft: number | null;
  monthlyCapacityKg: number | null;
  notes: string | null;
  createdAt: string;
}

// ---------- Dashboard ----------
export interface DashboardOverview {
  generatedAt: string;
  kpis: {
    farmers: { total: number; active: number; women: number; newThisMonth: number; giAuthorised: number };
    fpos: { total: number; partners: number; members: number; inPipeline: number };
    stores: { operational: number; upcoming: number };
    requests: { open: number; urgent: number; overdue: number; resolvedThisMonth: number; avgResolutionHours: number | null };
    assistance: { economicInr: number; inKindValueInr: number; farmersHelped: number; outstandingInr: number };
    resources: { alerts: number; stockValueInr: number; sourcingPotentialQuintal: number };
  };
  states: { stateCode: StateCode; farmers: number; fpos: number; stores: number; openRequests: number; assistanceInr: number }[];
  map: {
    stores: { id: string; code: string; name: string; type: StoreType; status: StoreStatus; city: string; stateCode: StateCode; latitude: number; longitude: number }[];
    fpos: { id: string; code: string; name: string; partnershipStatus: PartnershipStatus; district: string; stateCode: StateCode; totalMembers: number; latitude: number; longitude: number }[];
  };
  requestTrend: { month: string; opened: number; resolved: number }[];
  requestsByCategory: { category: RequestCategory; open: number }[];
  stockAlerts: Pick<ResourceTypeItem, 'id' | 'code' | 'name' | 'unit' | 'currentStock' | 'requiredQuantity' | 'reorderLevel' | 'health'>[];
  recentActivity: { id: string; entity: string; entityId: string; action: string; summary: string; createdAt: string; actor: Ref | null }[];
}

// ---------- Public website (agahani.in) ----------
export interface PublicStore {
  id: string;
  name: string;
  type: StoreType;
  status: StoreStatus;
  addressLine: string;
  locality: string | null;
  city: string;
  stateCode: StateCode;
  pincode: string | null;
  latitude: number;
  longitude: number;
  openedOn: string | null;
}

export interface PublicNetworkDistrict {
  stateCode: StateCode;
  district: string;
  fpos: number;
  members: number;
  crops: string[];
}

export interface PublicNetwork {
  farmers: number;
  villages: number;
  batchesTested: number;
  districts: PublicNetworkDistrict[];
}

export interface PublicProductItem {
  slug: string;
  name: string;
  nameHi: string | null;
  packSizeLabel: string;
  packSizeKg: number;
  sellingPriceInr: number;
  mrpInr: number;
  pricePerKgInr: number;
  marketAvgPerKgInr: number | null;
  marketCheckedOn: string | null;
  marketComparedAgainst: string | null;
  latestBatchCode: string | null;
  latestMillingDate: string | null;
  sourcingDistrict: string | null;
  giIndication: GiIndication;
  hasLabReport: boolean;
}

export interface ServiceabilityResult {
  pincode: string;
  serviceable: boolean;
  status: 'LIVE' | 'COMING_SOON' | 'WAITLIST';
  city: string;
  state: string;
  locality: string | null;
  localities: string[];
  deliveryDays: string[];
  nextDeliveryDay: string | null;
  orderCutoff: string | null;
  minimumOrderInr: number | null;
  deliveryFeeInr: number | null;
  messageEn: string;
  messageHi: string;
}

export interface PublicLabResultRow {
  parameter: string;
  parameterHi?: string | null;
  method: string;
  result: string;
  fssaiLimit: string;
  passed: boolean;
}

export interface PublicLabReport {
  id: string;
  batchCode: string;
  productSlug: string;
  productName: string;
  productNameHi: string;
  packSizeLabel: string;
  millingDate: string;
  sourcingDistrict: string;
  sourcingFpo: string | null;
  labName: string;
  nablCertNo: string;
  nablScopeUrl: string | null;
  reportNumber: string;
  sampleDrawnOn: string;
  reportIssuedOn: string;
  results: PublicLabResultRow[];
  summaryEn: string;
  summaryHi: string;
  pdfUrl: string | null;
  status: 'PUBLISHED' | 'HELD_BACK';
  heldBackReason: string | null;
  heldBackAction: string | null;
  journeyDates?: {
    harvest: string;
    collected: string;
    checked: string;
    milled: string;
    packed: string;
    firstSold: string | null;
  };
}

export interface PublicReview {
  id: string;
  customerName: string;
  locality: string;
  productSlug: string;
  productName: string;
  rating: number;
  monthLabel: string;
  createdAt: string;
  body: string;
  bodyHi?: string | null;
  photoUrl?: string | null;
  videoUrl?: string | null;
  verified: boolean;
  source: string;
  replyText?: string | null;
  replyBy?: string | null;
}

export interface PublicReviewSummary {
  totalCount: number;
  averageRating: number;
  distribution: { stars: number; count: number }[];
  showSummaryBar: boolean;
}

export interface PublicFarmerStory {
  id: string;
  slug: string;
  farmerName: string;
  farmerNameHi?: string | null;
  villageOrBlock: string;
  district: string;
  stateCode: StateCode;
  cropLabel: string;
  cropLabelHi?: string | null;
  fpoName: string;
  quoteOriginal: string;
  quoteEn: string;
  checkedFact: string;
  checkedFactHi?: string | null;
  portraitUrl: string;
  videoUrl?: string | null;
}

export interface CreateLeadResponse {
  ok: true;
  leadCode: string;
  serviceable: boolean;
  updatedExisting: boolean;
  messageEn: string;
  messageHi: string;
}

// ---------- Bulk import, Batch genealogy, Stock by store & Procurement ----------
export interface BulkImportRowPreview {
  rowNumber: number;
  status: 'READY' | 'DUPLICATE' | 'INVALID';
  summary: string;
  reason?: string;
  consentPending?: boolean;
}

export interface BulkImportPreviewResult {
  entity: 'FARMER' | 'FPO';
  fileName: string;
  totalRows: number;
  readyCount: number;
  duplicateCount: number;
  invalidCount: number;
  rows: BulkImportRowPreview[];
}

export interface BulkImportCommitResult {
  entity: 'FARMER' | 'FPO';
  importedCount: number;
  skippedCount: number;
  importLogId: string;
}

export interface StockBalanceItem {
  id: string;
  resourceTypeId: string;
  resourceTypeCode: string;
  resourceTypeName: string;
  unit: Unit;
  storeId: string;
  storeName: string;
  storeCity: string;
  quantity: number;
  updatedAt: string;
}

export interface BatchNodeItem {
  id: string;
  batchCode: string;
  stage: 'RAW_LOT' | 'MILLED_LOT' | 'PACKED_LOT';
  resourceType: { id: string; code: string; name: string };
  store: Ref | null;
  fpo: Ref | null;
  quantityKg: number;
  millingDate: string | null;
  millingYieldPct: number | null;
  unitCostInr: number | null;
  giEligible: boolean;
  createdAt: string;
}

export interface BatchGenealogyResult {
  batch: BatchNodeItem;
  upstream: BatchNodeItem[];
  downstream: BatchNodeItem[];
  labReport: PublicLabReport | null;
  storesSupplied: { storeId: string; storeName: string; quantity: number; occurredAt: string }[];
}

export interface ProcurementLotItem {
  id: string;
  code: string;
  farmer: { id: string; code: string; firstName: string; lastName: string | null } | null;
  fpo: Ref | null;
  resourceType: { id: string; code: string; name: string; unit: Unit };
  store: Ref;
  batchCode: string | null;
  grossWeightKg: number;
  moisturePct: number;
  foreignMatterPct: number;
  brokenGrainsPct: number;
  netWeightKg: number;
  mandiModalPerQtl: number;
  agahaniPremiumPerQtl: number;
  qualityDeductionInr: number;
  grossAmountInr: number;
  creditDeductedInr: number;
  netPayableInr: number;
  payoutStatus: 'PENDING' | 'APPROVED' | 'PAID';
  createdAt: string;
}

// ---------- Geography, Maps, Broadcasts, Insights & Quality (Spec v2) ----------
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
  history?: { id: string; areaAcres: number; changedBy: Ref | null; reason: string | null; changedAt: string }[];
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
  parcels: (FarmParcelItem & { farmerName: string; farmerCode: string; segment: LoyaltySegment; areaDiffers: boolean })[];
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
    status: 'LIVE' | 'COMING_SOON';
    latitude: number;
    longitude: number;
  }[];
  stateSummaries: MapStateSummary[];
  districts: MapDistrictNode[];
  cities: MapCityNode[];
  corridors: MapCorridorLink[];
}

export interface FarmerLookupMatch {
  id: string;
  code: string;
  firstName: string;
  lastName: string | null;
  phone: string;
  phoneOwner: PhoneOwner;
  village: string;
  block: string;
  district: string;
  stateCode: StateCode;
  fpoName: string | null;
  latitude: number | null;
  longitude: number | null;
  parcelsCount: number;
  locationConsentPending: boolean;
}

export interface FarmerLookupResult {
  matches: FarmerLookupMatch[];
  lookupsRemainingToday: number;
}

export interface BroadcastPriceRegionGroup {
  regionKey: string;
  mandiName: string;
  cropName: string;
  modalPriceInr: number | null;
  weeklyDeltaInr: number | null;
  agahaniOfferInr: number | null;
  collectionPointName: string | null;
  recipientCount: number;
  whatsappCount: number;
  smsCount: number;
  sampleHindiText: string;
  aiContextDraft: string;
}

export interface BroadcastPreviewResult {
  totalEligible: number;
  whatsappCount: number;
  smsOnlyCount: number;
  excludedCount: number;
  priceRegionCount: number;
  requiresSecondApproval: boolean;
  outsideTraiWindow: boolean;
  estimatedCostInr: number;
  regions: BroadcastPriceRegionGroup[];
  sampleMessages: { farmerCode: string; farmerName: string; channel: BroadcastChannel; text: string }[];
}

export interface BroadcastItem {
  id: string;
  code: string;
  title: string;
  channel: BroadcastChannel;
  status: BroadcastStatus;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  replyCount: number;
  optOutCount: number;
  estimatedCostInr: number;
  actualCostInr: number;
  requiresSecondApproval: boolean;
  approvedBy: Ref | null;
  secondApprovedBy: Ref | null;
  scheduledFor: string | null;
  createdAt: string;
}

export interface BroadcastRecipientItem {
  id: string;
  farmerId: string;
  farmerCode: string;
  farmerName: string;
  regionKey: string;
  channel: BroadcastChannel;
  status: string;
  renderedText: string;
  errorReason: string | null;
  costInr: number;
  sentAt: string | null;
  repliedText: string | null;
}

export interface FarmerInsightsResult {
  farmerId: string;
  farmerCode: string;
  supportNeed: SupportNeedLevel;
  supportReasons: string[];
  loyaltyScore: number;
  segment: LoyaltySegment;
  lowConfidence: boolean;
  parts: LoyaltyScorePart[];
  explanation: string;
  nextStep: string;
  aiDrafted: boolean;
  estimates: {
    cropName: string;
    season: string;
    areaAcres: number;
    areaSource: 'MAPPED' | 'DECLARED';
    yieldSource: 'FARMER_HISTORY' | 'DISTRICT_AVG';
    lowQuintal: number;
    highQuintal: number;
    sanityFlags: string[];
  }[];
  computedAt: string;
}

export interface SegmentSummaryResponse {
  bySegment: { segment: LoyaltySegment; count: number }[];
  byDistrict: { district: string; champion: number; rising: number; atRisk: number; occasional: number; newCount: number; dormant: number }[];
  weeklySummary: string;
  aiDrafted: boolean;
}

export interface LabRegisterItem {
  id: string;
  name: string;
  city: string | null;
  nablCertNo: string;
  scopeSummary: string | null;
  validUntil: string;
  isAccreditationExpired: boolean;
}

export interface QualityLimitItem {
  id: string;
  productSlug: string;
  parameter: string;
  maxLimit: number;
  unit: string;
  severity: QualitySeverity;
  source: string;
}

export interface LabDocumentResultRow {
  id: string;
  parameter: string;
  method: string;
  value: number;
  unit: string;
  normalisedValue: number | null;
  limitValue: number | null;
  limitUnit: string | null;
  passed: boolean;
  severity: QualitySeverity | null;
  confidence: number;
}

export interface LabDocumentItem {
  id: string;
  fpoId: string;
  fpoName: string;
  lotCode: string | null;
  batchCode: string | null;
  productSlug: string;
  labName: string | null;
  nablCertNo: string | null;
  reportNumber: string;
  sampleReceivedOn: string;
  reportIssuedOn: string;
  fileName: string;
  fileHash: string;
  reviewStatus: DocumentReviewStatus;
  integrityConcerns: string[];
  aiConfidence: number;
  aiDrafted: boolean;
  results: LabDocumentResultRow[];
  confirmedBy: Ref | null;
  confirmedAt: string | null;
  createdAt: string;
}

export interface FpoQualitySummary {
  fpoId: string;
  qualityBand: FpoQualityBand;
  qualityScore: number;
  documentUnderReview: boolean;
  testedLotsCount12m: number;
  criticalCount12m: number;
  majorCount3m: number;
  documents: LabDocumentItem[];
  history: { id: string; score: number; band: FpoQualityBand; note: string | null; confirmedBy: Ref | null; computedAt: string }[];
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
  recentAiCalls: { id: string; task: AiTaskType; model: string; tokens: number; costInr: number; latencyMs: number; outcome: string; createdAt: string }[];
}
