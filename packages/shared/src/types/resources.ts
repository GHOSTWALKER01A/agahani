import type { StateCode } from '../constants/indian-states';
import type { StockHealth } from '../constants/rules';
import type {
  BatchStage,
  GiIndication,
  PriceSource,
  ProcurementPayoutStatus,
  ResourceStage,
  Season,
  StockMovementType,
  Unit,
} from '../enums';
import type { Ref } from './common';
import type { PublicLabReport } from './public';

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
  harvestSeason: Season | null;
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

export interface PriceHistoryPoint {
  id: string;
  market: string;
  stateCode: StateCode;
  minPriceInr: number;
  maxPriceInr: number;
  modalPriceInr: number;
  priceDate: string;
  source: PriceSource | string;
}

export interface MarketBoardRow {
  resourceType: {
    id: string;
    code: string;
    name: string;
    variety: string | null;
    stage: ResourceStage;
    unit: Unit;
    product: { name: string };
  };
  latest: LatestPrice | null;
  ourAvgCostPerQuintal: number | null;
  history: { priceDate: string; modalPriceInr: number }[];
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
  stage: BatchStage;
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
  payoutStatus: ProcurementPayoutStatus;
  createdAt: string;
}
