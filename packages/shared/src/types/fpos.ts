import type { StateCode } from '../constants/indian-states';
import type {
  DocumentReviewStatus,
  FpoLegalForm,
  FpoQualityBand,
  PartnershipStatus,
  QualitySeverity,
} from '../enums';
import type { CreateFpoData } from '../schemas/fpo';
import type { Ref, Serialized } from './common';
import type { FarmerListItem } from './farmers';

export interface FpoListItem {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  legalForm: FpoLegalForm;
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
  farmers: Pick<
    FarmerListItem,
    'id' | 'code' | 'firstName' | 'lastName' | 'village' | 'totalLandAcres' | 'status'
  >[];
  totals: {
    linkedFarmers: number;
    openRequests: number;
    assistanceValueInr: number;
    suppliedQuantityKg: number;
  };
};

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
  history: {
    id: string;
    score: number;
    band: FpoQualityBand;
    note: string | null;
    confirmedBy: Ref | null;
    computedAt: string;
  }[];
}
