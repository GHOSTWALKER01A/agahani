import type {
  AssistanceNature,
  AssistanceType,
  LandholdingClass,
  Priority,
  RequestStatus,
  StockMovementType,
  Unit,
} from '../enums';

export const ACRES_PER_HECTARE = 2.47105;

/** Agriculture Census classes: <1 ha marginal, 1–2 small, 2–4 semi-medium, 4–10 medium, ≥10 large. */
export function landholdingClassFromAcres(totalAcres: number): LandholdingClass {
  const ha = totalAcres / ACRES_PER_HECTARE;
  if (ha < 1) return 'MARGINAL';
  if (ha < 2) return 'SMALL';
  if (ha < 4) return 'SEMI_MEDIUM';
  if (ha < 10) return 'MEDIUM';
  return 'LARGE';
}

/** Response-time targets per priority, in hours. */
export const REQUEST_SLA_HOURS: Record<Priority, number> = {
  URGENT: 24,
  HIGH: 72,
  MEDIUM: 24 * 7,
  LOW: 24 * 14,
};

export const OPEN_REQUEST_STATUSES: readonly RequestStatus[] = [
  'OPEN',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'ON_HOLD',
];

/** Allowed status moves. Anything not listed is rejected by the API. */
export const REQUEST_STATUS_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  OPEN: ['ACKNOWLEDGED', 'IN_PROGRESS', 'REJECTED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'ON_HOLD', 'REJECTED'],
  IN_PROGRESS: ['ON_HOLD', 'RESOLVED', 'REJECTED'],
  ON_HOLD: ['IN_PROGRESS', 'REJECTED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  REJECTED: ['OPEN'],
  CLOSED: [],
};

/** Statuses that need a written note when entered. */
export const STATUSES_REQUIRING_NOTE: readonly RequestStatus[] = [
  'RESOLVED',
  'REJECTED',
  'ON_HOLD',
];

/** Default nature for each assistance type (the form pre-selects it; staff can override). */
export const ASSISTANCE_TYPE_NATURE: Record<AssistanceType, AssistanceNature> = {
  SEED_SUPPLY: 'IN_KIND',
  FERTILIZER_SUPPLY: 'IN_KIND',
  CROP_PROTECTION_SUPPLY: 'IN_KIND',
  EQUIPMENT_SUPPORT: 'IN_KIND',
  INPUT_CREDIT: 'ECONOMIC',
  CASH_ADVANCE: 'ECONOMIC',
  PRICE_PREMIUM: 'ECONOMIC',
  ASSURED_PROCUREMENT: 'ECONOMIC',
  TRANSPORT_SUPPORT: 'SERVICE',
  STORAGE_SUPPORT: 'SERVICE',
  SOIL_TESTING: 'SERVICE',
  TRAINING: 'SERVICE',
  ADVISORY: 'SERVICE',
  SCHEME_FACILITATION: 'SERVICE',
  INSURANCE_FACILITATION: 'SERVICE',
  OTHER: 'SERVICE',
};

/** +1 adds to stock, -1 removes from stock. */
export const STOCK_DIRECTION: Record<StockMovementType, 1 | -1> = {
  INWARD_FARMER: 1,
  INWARD_FPO: 1,
  INWARD_OTHER: 1,
  PROCESSING_OUTPUT: 1,
  RETURN_IN: 1,
  ADJUSTMENT_IN: 1,
  PROCESSING_CONSUMED: -1,
  SALE: -1,
  SAMPLE: -1,
  WASTAGE: -1,
  ADJUSTMENT_OUT: -1,
};

/** Conversion to kilograms, used to compare stock with mandi prices (quoted per quintal). */
export const UNIT_TO_KG: Partial<Record<Unit, number>> = { KG: 1, QUINTAL: 100, TONNE: 1000 };

export type StockHealth = 'OUT' | 'CRITICAL' | 'LOW' | 'OK';

export function stockHealth(current: number, reorderLevel: number, required: number): StockHealth {
  if (current <= 0) return 'OUT';
  if (reorderLevel > 0 && current < reorderLevel * 0.5) return 'CRITICAL';
  if (current < reorderLevel || (required > 0 && current < required)) return 'LOW';
  return 'OK';
}

export interface ProcurementSettlementInput {
  grossWeightKg: number;
  moisturePct: number;
  foreignMatterPct: number;
  mandiModalPerQtl: number;
  agahaniPremiumPerQtl: number;
  deductCreditInr?: number;
}

export interface ProcurementSettlementResult {
  netWeightKg: number;
  qualityDeductionInr: number;
  grossAmountInr: number;
  creditDeductedInr: number;
  netPayableInr: number;
  farmerBenefitInr: number;
  ratePerKg: number;
}

/**
 * Shared weighbridge settlement math used by both API transaction and dashboard live preview:
 * - Moisture above 12% and foreign matter above 1% reduce payable weight (capped at 40%).
 * - Agahani farmer premium above mandi modal is tracked transparently as PRICE_PREMIUM aid.
 */
export function calculateProcurementSettlement(
  input: ProcurementSettlementInput,
): ProcurementSettlementResult {
  const grossKg =
    Number.isFinite(input.grossWeightKg) && input.grossWeightKg > 0 ? input.grossWeightKg : 0;
  const moisture = Number.isFinite(input.moisturePct) ? Math.max(0, input.moisturePct) : 12;
  const fm = Number.isFinite(input.foreignMatterPct) ? Math.max(0, input.foreignMatterPct) : 0;

  const excessMoisturePct = Math.max(0, moisture - 12);
  const excessFmPct = Math.max(0, fm - 1);
  const deductionRatio = Math.min(0.4, (excessMoisturePct + excessFmPct) / 100);
  const netWeightKg = Math.round(grossKg * (1 - deductionRatio) * 1000) / 1000;

  const modal =
    Number.isFinite(input.mandiModalPerQtl) && input.mandiModalPerQtl > 0
      ? input.mandiModalPerQtl
      : 0;
  const premium =
    Number.isFinite(input.agahaniPremiumPerQtl) && input.agahaniPremiumPerQtl > 0
      ? input.agahaniPremiumPerQtl
      : 0;
  const ratePerKg = (modal + premium) / 100;

  const grossWithoutDeduction = grossKg * ratePerKg;
  const grossAmountInr = Math.round(netWeightKg * ratePerKg * 100) / 100;
  const qualityDeductionInr = Math.max(
    0,
    Math.round((grossWithoutDeduction - grossAmountInr) * 100) / 100,
  );
  const creditDeductedInr = Math.min(
    grossAmountInr,
    Math.max(0, Number(input.deductCreditInr || 0)),
  );
  const netPayableInr = Math.round((grossAmountInr - creditDeductedInr) * 100) / 100;
  const farmerBenefitInr = Math.round((netWeightKg / 100) * premium * 100) / 100;

  return {
    netWeightKg,
    qualityDeductionInr,
    grossAmountInr,
    creditDeductedInr,
    netPayableInr,
    farmerBenefitInr,
    ratePerKg,
  };
}
