import type { StateCode } from '../constants/indian-states';
import type { LoyaltyScorePart } from '../constants/scoring';
import type {
  FarmerStatus,
  Gender,
  LandholdingClass,
  LoyaltySegment,
  PhoneOwner,
  Season,
  SupportNeedLevel,
} from '../enums';
import type { CreateFarmerData, FarmerCropData } from '../schemas/farmer';
import type { Ref, Serialized } from './common';
import type { AssistanceListItem, RequestListItem } from './operations';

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

export type FarmerDetail = Omit<
  Serialized<CreateFarmerData>,
  'bankAccountNumber' | 'consentGiven' | 'crops'
> & {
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
  totals: {
    assistanceValueInr: number;
    farmerBenefitInr: number;
    outstandingInr: number;
    openRequests: number;
  };
};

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
    season: Season;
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
  byDistrict: {
    district: string;
    champion: number;
    rising: number;
    atRisk: number;
    occasional: number;
    newCount: number;
    dormant: number;
  }[];
  weeklySummary: string;
  aiDrafted: boolean;
}
