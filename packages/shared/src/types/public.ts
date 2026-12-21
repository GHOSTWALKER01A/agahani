import type { StateCode } from '../constants/indian-states';
import type {
  DeliveryFrequency,
  DeliveryZoneStatus,
  EnquiryKind,
  EnquiryStatus,
  GiIndication,
  LeadSource,
  LeadStatus,
  ReviewSource,
} from '../enums';
import type { SpreadsheetProvider } from '../schemas/public';

export interface PublicStore {
  id: string;
  name: string;
  type: string;
  status: string;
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
  source: ReviewSource;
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

export interface LeadItem {
  id: string;
  code: string;
  source: LeadSource;
  status: LeadStatus;
  name: string;
  mobile: string;
  email: string | null;
  pincode: string;
  city: string | null;
  locality: string | null;
  serviceable: boolean;
  frequency: DeliveryFrequency | null;
  note: string | null;
  sheetSyncStatus?: string;
  sheetRowNumber?: number | null;
  sheetSyncError?: string | null;
  createdAt: string;
}

export interface LeadAnalytics {
  summary: {
    total: number;
    serviceable: number;
    waitlist: number;
    serviceablePct: number;
    converted: number;
  };
  funnel: { stage: string; count: number }[];
  dailyTrend: { day: string; serviceable: number; waitlist: number; total: number }[];
  pincodeDemand: {
    pincode: string;
    city: string;
    locality: string;
    total: number;
    serviceable: number;
    waitlist: number;
  }[];
  productDemand: { slug: string; households: number; totalQty: number }[];
  bySource: { name: string; value: number }[];
  byStatus: { name: string; value: number }[];
  byFrequency: { name: string; value: number }[];
  byUtm: { name: string; value: number }[];
}

export interface DeliveryZoneItem {
  id: string;
  pincode: string;
  locality: string;
  localities: string[];
  city: string;
  state: string;
  status: DeliveryZoneStatus;
  deliveryDays: string[];
  orderCutoff: string | null;
  minimumOrderInr: number | null;
  deliveryFeeInr: number | null;
  isActive: boolean;
}

export interface LeadSyncStatusPayload {
  provider: SpreadsheetProvider;
  cloudConfigured: boolean;
  googleReady: boolean;
  ms365Ready: boolean;
  hasGoogleCredentials: boolean;
  serviceAccountEmail: string | null;
  sheetId: string | null;
  sheetTab: string;
  sheetWebUrl: string | null;
  ms365TableName: string;
  autoSnapshotXlsx: boolean;
  localWorkbookExists: boolean;
  localWorkbookPath: string;
  exportDownloadPath: string;
  counts: {
    total: number;
    PENDING: number;
    SYNCED: number;
    RETRYING: number;
    FAILED: number;
    SKIPPED_UNCONFIGURED: number;
  };
  lastSyncedAt: string | null;
  lastSyncedCode: string | null;
  updatedAt: string | null;
}

export interface EnquiryItem {
  id: string;
  kind: EnquiryKind;
  name: string;
  organisation: string | null;
  phone: string;
  email: string | null;
  stateCode: StateCode | null;
  district: string | null;
  message: string;
  status: EnquiryStatus;
  createdAt: string;
}
