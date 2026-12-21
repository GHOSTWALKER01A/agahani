import type { StateCode } from '../constants/indian-states';
import type {
  AssistanceNature,
  AssistanceStatus,
  AssistanceType,
  BroadcastChannel,
  PaymentMode,
  Priority,
  RepaymentStatus,
  RequestCategory,
  RequestChannel,
  RequestEventType,
  RequestKind,
  RequestStatus,
  Season,
  Unit,
} from '../enums';
import type { Ref } from './common';

export interface RequestListItem {
  id: string;
  ticketNo: string;
  kind: RequestKind;
  category: RequestCategory;
  title: string;
  priority: Priority;
  status: RequestStatus;
  channel: RequestChannel;
  quantity: number | null;
  unit: Unit | null;
  estimatedValueInr: number | null;
  neededBy: string | null;
  slaDueAt: string;
  resolvedAt: string | null;
  createdAt: string;
  farmer: {
    id: string;
    code: string;
    firstName: string;
    lastName: string | null;
    village: string;
    district: string;
    stateCode: StateCode;
    phone: string;
  } | null;
  fpo: Ref | null;
  assignedTo: Ref | null;
  resourceType: { id: string; code: string; name: string } | null;
}

export interface RequestCounts {
  open: number;
  resolved: number;
  all: number;
  overdue: number;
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
  farmer: {
    id: string;
    code: string;
    firstName: string;
    lastName: string | null;
    village: string;
    stateCode: StateCode;
  } | null;
  fpo: Ref | null;
  request: { id: string; ticketNo: string } | null;
  resourceType: { id: string; code: string; name: string } | null;
}

export interface AssistanceRepayment {
  id: string;
  amountInr: number;
  paidOn: string;
  mode: PaymentMode;
  reference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface AssistanceDetail extends AssistanceListItem {
  description: string | null;
  interestRatePct: number | null;
  season: Season | null;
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

export interface InboundMessageItem {
  id: string;
  fromPhone: string;
  channel: BroadcastChannel;
  text: string | null;
  intent: string | null;
  receivedAt: string;
  farmer: {
    id: string;
    code: string;
    firstName: string;
    lastName: string | null;
    district: string;
  } | null;
}
