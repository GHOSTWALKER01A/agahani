import type { StateCode } from '../constants/indian-states';
import type {
  BroadcastChannel,
  BroadcastStatus,
  LoyaltySegment,
  PartnershipStatus,
  RequestCategory,
  StoreStatus,
  StoreType,
  SupportNeedLevel,
} from '../enums';
import type { Ref } from './common';
import type { LeadAnalytics, LeadSyncStatusPayload } from './public';
import type { ResourceTypeItem } from './resources';

export interface DashboardOverview {
  generatedAt: string;
  kpis: {
    farmers: {
      total: number;
      active: number;
      women: number;
      newThisMonth: number;
      giAuthorised: number;
    };
    fpos: { total: number; partners: number; members: number; inPipeline: number };
    stores: { operational: number; upcoming: number };
    requests: {
      open: number;
      urgent: number;
      overdue: number;
      resolvedThisMonth: number;
      avgResolutionHours: number | null;
    };
    assistance: {
      economicInr: number;
      inKindValueInr: number;
      farmersHelped: number;
      outstandingInr: number;
    };
    resources: { alerts: number; stockValueInr: number; sourcingPotentialQuintal: number };
  };
  states: {
    stateCode: StateCode;
    farmers: number;
    fpos: number;
    stores: number;
    openRequests: number;
    assistanceInr: number;
  }[];
  map: {
    stores: {
      id: string;
      code: string;
      name: string;
      type: StoreType;
      status: StoreStatus;
      city: string;
      stateCode: StateCode;
      latitude: number;
      longitude: number;
    }[];
    fpos: {
      id: string;
      code: string;
      name: string;
      partnershipStatus: PartnershipStatus;
      district: string;
      stateCode: StateCode;
      totalMembers: number;
      latitude: number;
      longitude: number;
    }[];
  };
  requestTrend: { month: string; opened: number; resolved: number }[];
  requestsByCategory: { category: RequestCategory; open: number }[];
  stockAlerts: Pick<
    ResourceTypeItem,
    | 'id'
    | 'code'
    | 'name'
    | 'unit'
    | 'currentStock'
    | 'requiredQuantity'
    | 'reorderLevel'
    | 'health'
  >[];
  recentActivity: {
    id: string;
    entity: string;
    entityId: string;
    action: string;
    summary: string;
    createdAt: string;
    actor: Ref | null;
  }[];
}

export interface WorkspaceData {
  generatedAt: string;
  overview: DashboardOverview;
  leads: {
    analytics: LeadAnalytics;
    sheetStatus: LeadSyncStatusPayload;
    zones: { total: number; live: number; waitlistZones: number };
    labReportsCount: number;
  };
  farmers: {
    loyaltySegments: { segment: LoyaltySegment; count: number }[];
    supportBreakdown: { level: SupportNeedLevel | 'NONE'; count: number }[];
  };
  procurement: {
    totalLots: number;
    paidLots: number;
    totalWeightQtl: number;
    totalGrossInr: number;
    monthlyTrend: {
      month: string;
      weightQtl: number;
      grossInr: number;
      netPayableInr: number;
      lots: number;
    }[];
    byCommodity: { commodity: string; weightQtl: number; grossInr: number; lots: number }[];
  };
  broadcasts: {
    totalCampaigns: number;
    delivered: number;
    read: number;
    replies: number;
    campaigns: {
      code: string;
      title: string;
      channel: BroadcastChannel;
      status: BroadcastStatus;
      recipients: number;
      delivered: number;
      read: number;
      replies: number;
      failed: number;
      costInr: number;
      createdAt: string;
    }[];
  };
  assistance: {
    totalRecords: number;
    disbursedInr: number;
    repaidInr: number;
    farmerBenefitInr: number;
  };
  ai: {
    calls30d: number;
    spendInr30d: number;
    tokens30d: number;
  };
}
