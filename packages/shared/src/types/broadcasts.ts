import type { BroadcastChannel, BroadcastStatus } from '../enums';
import type { Ref } from './common';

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
  sampleMessages: {
    farmerCode: string;
    farmerName: string;
    channel: BroadcastChannel;
    text: string;
  }[];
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
