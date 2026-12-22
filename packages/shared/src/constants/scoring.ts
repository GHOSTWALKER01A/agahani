import type {
  FpoQualityBand,
  LandholdingClass,
  LoyaltySegment,
  QualitySeverity,
  SupportNeedLevel,
} from '../enums';

export interface LoyaltyWeightsConfig {
  supplyShare: number;
  consistency: number;
  commitmentKept: number;
  quality: number;
  repayment: number;
  engagement: number;
}

export const DEFAULT_LOYALTY_WEIGHTS: LoyaltyWeightsConfig = {
  supplyShare: 35,
  consistency: 20,
  commitmentKept: 15,
  quality: 10,
  repayment: 10,
  engagement: 10,
};

export interface QualityPenaltiesConfig {
  criticalPenalty: number;
  majorPenalty: number;
  minorPenalty: number;
  intakeHalfWeight: boolean;
}

export const DEFAULT_QUALITY_PENALTIES: QualityPenaltiesConfig = {
  criticalPenalty: 40,
  majorPenalty: 15,
  minorPenalty: 5,
  intakeHalfWeight: true,
};

export interface LocalUnitConversion {
  district: string;
  unitName: string;
  acresPerUnit: number;
}

export const DEFAULT_LOCAL_LAND_UNITS: LocalUnitConversion[] = [
  { district: 'Garhwa', unitName: 'Bigha (Palamu)', acresPerUnit: 0.625 },
  { district: 'Palamu', unitName: 'Bigha (Palamu)', acresPerUnit: 0.625 },
  { district: 'Rohtas', unitName: 'Bigha (Shahabad)', acresPerUnit: 0.62 },
  { district: 'Bhagalpur', unitName: 'Bigha (Angika)', acresPerUnit: 0.625 },
  { district: 'Madhubani', unitName: 'Kattha x20 (Mithila Bigha)', acresPerUnit: 0.88 },
  { district: 'Darbhanga', unitName: 'Kattha x20 (Mithila Bigha)', acresPerUnit: 0.88 },
];

export interface ExpansionWeightsConfig {
  sell: {
    agahaniDemand: number;
    householdsDensity: number;
    economicLevel: number;
    modernGrocery: number;
    deliveryCost: number;
    quickCommerce: number;
  };
  source: {
    cropProduction: number;
    matchingFpos: number;
    priceRoom: number;
    distanceToMill: number;
    existingNetwork: number;
    giRegionMatch: number;
  };
}

export const DEFAULT_EXPANSION_WEIGHTS: ExpansionWeightsConfig = {
  sell: {
    agahaniDemand: 30,
    householdsDensity: 20,
    economicLevel: 20,
    modernGrocery: 10,
    deliveryCost: 15,
    quickCommerce: 5,
  },
  source: {
    cropProduction: 30,
    matchingFpos: 20,
    priceRoom: 15,
    distanceToMill: 15,
    existingNetwork: 15,
    giRegionMatch: 5,
  },
};

/**
 * Fairness guardrail (Section 6 & Section 11):
 * Notice `gender`, `socialCategory`, and `religion` are intentionally ABSENT from this input type.
 * Scores are strictly transparent rules over agronomic & supply records.
 */
export interface FarmerScoringInput {
  landholdingClass: LandholdingClass;
  totalLandAcres: number;
  irrigatedLandAcres?: number | null;
  ownsTractor: boolean;
  hasOutstandingLoan: boolean;
  schemesCount: number;
  incomeBand?: string | null;
  // Agronomic & supply signals:
  soldLastTwoSeasonsKg: number;
  estimatedMarketableSurplusKg: number;
  seasonsSuppliedCount: number;
  seasonsGrownTargetCropCount: number;
  inactiveSeasonsCount: number;
  committedKg: number;
  deliveredAgainstCommitmentKg: number;
  totalLotsCount: number;
  passedIntakeLotsCount: number;
  tookCredit: boolean;
  repaymentsOnTimeRatio: number | null; // 0..1 when tookCredit = true
  engagementEventsCount: number; // replies + trainings attended
}

export interface LoyaltyScorePart {
  key: keyof LoyaltyWeightsConfig;
  label: string;
  weight: number;
  effectiveWeight: number;
  score: number | null; // 0..100 or null when missing data
}

export interface ComputedFarmerInsight {
  supportNeed: SupportNeedLevel;
  supportReasons: string[];
  loyaltyScore: number;
  segment: LoyaltySegment;
  lowConfidence: boolean;
  parts: LoyaltyScorePart[];
}

export function computeFarmerInsights(
  input: FarmerScoringInput,
  weights: LoyaltyWeightsConfig = DEFAULT_LOYALTY_WEIGHTS,
): ComputedFarmerInsight {
  // 1. Support Need (never used for exclusion — sorts outreach/support priority)
  let needPts = 0;
  const supportReasons: string[] = [];
  if (input.landholdingClass === 'MARGINAL' || input.landholdingClass === 'SMALL') {
    needPts += 2;
    supportReasons.push(`${input.landholdingClass.toLowerCase()} landholding`);
  }
  const irrRatio =
    input.totalLandAcres > 0 && input.irrigatedLandAcres != null
      ? input.irrigatedLandAcres / input.totalLandAcres
      : 0;
  if (irrRatio < 0.35) {
    needPts += 2;
    supportReasons.push('low irrigation coverage (<35%)');
  }
  if (!input.ownsTractor) {
    needPts += 1;
    supportReasons.push('no tractor owned');
  }
  if (input.hasOutstandingLoan) {
    needPts += 1;
    supportReasons.push('active credit obligation');
  }
  if (input.schemesCount === 0) {
    needPts += 1;
    supportReasons.push('no government schemes enrolled yet');
  }
  if (input.incomeBand === 'UPTO_50K' || input.incomeBand === 'FROM_50K_TO_1L') {
    needPts += 1;
    supportReasons.push('household farm income band under ₹1L');
  }
  const supportNeed: SupportNeedLevel = needPts >= 5 ? 'HIGH' : needPts >= 2 ? 'MEDIUM' : 'LOW';

  // 2. Six-part transparent loyalty score with dynamic weight redistribution when data is missing
  const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  const supplyRatio =
    input.estimatedMarketableSurplusKg > 0
      ? input.soldLastTwoSeasonsKg / input.estimatedMarketableSurplusKg
      : null;
  const supplyShareScore = supplyRatio !== null ? clamp100(supplyRatio * 100) : null;

  const consistencyScore =
    input.seasonsGrownTargetCropCount > 0
      ? clamp100((input.seasonsSuppliedCount / input.seasonsGrownTargetCropCount) * 100)
      : null;

  const commitmentScore =
    input.committedKg > 0
      ? clamp100((input.deliveredAgainstCommitmentKg / input.committedKg) * 100)
      : null;

  const qualityScore =
    input.totalLotsCount > 0
      ? clamp100((input.passedIntakeLotsCount / input.totalLotsCount) * 100)
      : null;

  const repaymentScore =
    input.tookCredit && input.repaymentsOnTimeRatio !== null
      ? clamp100(input.repaymentsOnTimeRatio * 100)
      : null;

  const engagementScore =
    input.totalLotsCount > 0 || input.engagementEventsCount > 0
      ? clamp100(Math.min(1, input.engagementEventsCount / 4) * 100)
      : null;

  const rawParts: {
    key: keyof LoyaltyWeightsConfig;
    label: string;
    weight: number;
    score: number | null;
  }[] = [
    {
      key: 'supplyShare',
      label: 'Supply share',
      weight: weights.supplyShare,
      score: supplyShareScore,
    },
    {
      key: 'consistency',
      label: 'Consistency',
      weight: weights.consistency,
      score: consistencyScore,
    },
    {
      key: 'commitmentKept',
      label: 'Commitment kept',
      weight: weights.commitmentKept,
      score: commitmentScore,
    },
    { key: 'quality', label: 'Quality pass rate', weight: weights.quality, score: qualityScore },
    {
      key: 'repayment',
      label: 'On-time credit repayment',
      weight: weights.repayment,
      score: repaymentScore,
    },
    {
      key: 'engagement',
      label: 'Messaging & training engagement',
      weight: weights.engagement,
      score: engagementScore,
    },
  ];

  const availableWeightSum = rawParts.reduce((s, p) => (p.score !== null ? s + p.weight : s), 0);
  const lowConfidence =
    rawParts.filter((p) => p.score === null).length >= 3 || input.totalLotsCount === 0;

  let weightedTotal = 0;
  const parts: LoyaltyScorePart[] = rawParts.map((p) => {
    const effectiveWeight =
      availableWeightSum > 0 && p.score !== null
        ? Math.round((p.weight / availableWeightSum) * 1000) / 10
        : 0;
    if (p.score !== null && availableWeightSum > 0) {
      weightedTotal += p.score * (p.weight / availableWeightSum);
    }
    return { ...p, effectiveWeight };
  });

  const loyaltyScore = Math.round(weightedTotal);

  // 3. 2x2 Quadrant Segment Classification (Section 6, p. 14)
  let segment: LoyaltySegment;
  if (input.totalLotsCount === 0 && input.soldLastTwoSeasonsKg <= 0) {
    segment = 'NEW';
  } else if (input.inactiveSeasonsCount >= 2) {
    segment = 'DORMANT';
  } else {
    const longTrack = input.seasonsSuppliedCount >= 2;
    const highShare = (supplyShareScore ?? 0) >= 60;
    if (longTrack && highShare) segment = 'CHAMPION';
    else if (!longTrack && highShare) segment = 'RISING';
    else if (longTrack && !highShare) segment = 'AT_RISK';
    else segment = 'OCCASIONAL';
  }

  return { supportNeed, supportReasons, loyaltyScore, segment, lowConfidence, parts };
}

/** Normalises common lab test units before FSSAI comparison (Section 7, p. 17). */
export function normaliseQualityUnit(value: number, fromUnit: string, targetUnit: string): number {
  const f = fromUnit.trim().toLowerCase();
  const t = targetUnit.trim().toLowerCase();
  if (f === t) return value;
  if (f === 'ppb' && (t === 'µg/kg' || t === 'ug/kg' || t === 'mcg/kg')) return value;
  if (f === 'ppm' && (t === 'mg/kg' || t === 'mg/l')) return value;
  if (f === 'ppm' && (t === 'µg/kg' || t === 'ug/kg')) return value * 1000;
  if (f === 'ppb' && t === 'mg/kg') return value / 1000;
  if ((f === 'g/100g' || f === 'g per 100 g') && t === '%') return value;
  if (f === 'mg/100g' && t === '%') return value / 100;
  return value;
}

export interface QualityCheckObservation {
  source: 'LAB' | 'INTAKE';
  ageMonths: number;
  failed: boolean;
  severity?: QualitySeverity;
}

export interface FpoQualityEvaluation {
  score: number;
  proposedBand: FpoQualityBand;
  criticalCount12m: number;
  majorCount3m: number;
  testedLotsCount12m: number;
  requiresAdminRedConfirm: boolean;
}

export function computeFpoQualityScore(
  observations: QualityCheckObservation[],
  penalties: QualityPenaltiesConfig = DEFAULT_QUALITY_PENALTIES,
  confirmedDocumentConcern = false,
): FpoQualityEvaluation {
  const recent = observations.filter((o) => o.ageMonths <= 12);
  const testedLotsCount12m = recent.filter((o) => o.source === 'LAB').length;

  let deduction = 0;
  let criticalCount12m = 0;
  let criticalCount6m = 0;
  let majorCount3m = 0;

  for (const o of recent) {
    if (!o.failed || !o.severity) continue;
    const mult = o.source === 'INTAKE' && penalties.intakeHalfWeight ? 0.5 : 1;
    if (o.severity === 'CRITICAL') {
      criticalCount12m++;
      if (o.ageMonths <= 6) criticalCount6m++;
      deduction += penalties.criticalPenalty * mult;
    } else if (o.severity === 'MAJOR') {
      if (o.ageMonths <= 3) majorCount3m++;
      deduction += penalties.majorPenalty * mult;
    } else {
      deduction += penalties.minorPenalty * mult;
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(100 - deduction)));

  let proposedBand: FpoQualityBand;
  if (confirmedDocumentConcern) {
    proposedBand = 'HIGH_RISK';
  } else if (testedLotsCount12m < 3) {
    proposedBand = 'INSUFFICIENT_DATA';
  } else if (score < 50 || criticalCount12m >= 2) {
    proposedBand = 'HIGH_RISK';
  } else if (score < 70 || criticalCount12m >= 1 || majorCount3m >= 2) {
    proposedBand = 'WATCH';
  } else if (score >= 85 && testedLotsCount12m >= 5 && criticalCount12m === 0) {
    proposedBand = 'TRUSTED';
  } else if (score >= 70 && criticalCount6m === 0) {
    proposedBand = 'GOOD';
  } else {
    proposedBand = 'WATCH';
  }

  return {
    score,
    proposedBand,
    criticalCount12m,
    majorCount3m,
    testedLotsCount12m,
    requiresAdminRedConfirm: proposedBand === 'HIGH_RISK',
  };
}

export interface ExpansionPlaceMetrics {
  areaCode: string;
  areaName: string;
  district?: string;
  stateCode?: string;
  indicators: Record<string, { value: number; unit: string; source: string; year: number }>;
}

export interface ScoredExpansionPlace extends ExpansionPlaceMetrics {
  totalScore: number;
  confidencePct: number;
  breakdown: {
    key: string;
    scaledScore: number;
    weightedContribution: number;
    weight: number;
    missing: boolean;
  }[];
}

export function scoreWhereNextPlaces(
  places: ExpansionPlaceMetrics[],
  weights: Record<string, number>,
): ScoredExpansionPlace[] {
  const keys = Object.keys(weights);
  if (!places.length || !keys.length) return [];

  const bounds: Record<string, { min: number; max: number }> = {};
  for (const k of keys) {
    const vals = places
      .map((p) => p.indicators[k]?.value)
      .filter((v): v is number => v !== undefined);
    bounds[k] = vals.length
      ? { min: Math.min(...vals), max: Math.max(...vals) }
      : { min: 0, max: 1 };
  }

  return places
    .map((place) => {
      let availWeight = 0;
      let totalWeight = 0;
      let rawSum = 0;
      const breakdown = keys.map((k) => {
        const w = weights[k] ?? 0;
        totalWeight += w;
        const entry = place.indicators[k];
        if (!entry) {
          return { key: k, scaledScore: 0, weightedContribution: 0, weight: w, missing: true };
        }
        availWeight += w;
        const b = bounds[k]!;
        const span = b.max - b.min;
        const scaledScore = span > 0 ? Math.round(((entry.value - b.min) / span) * 100) : 50;
        const weightedContribution = (scaledScore * w) / 100;
        rawSum += scaledScore * w;
        return {
          key: k,
          scaledScore,
          weightedContribution: Math.round(weightedContribution * 10) / 10,
          weight: w,
          missing: false,
        };
      });

      const totalScore = availWeight > 0 ? Math.round(rawSum / availWeight) : 0;
      const confidencePct = totalWeight > 0 ? Math.round((availWeight / totalWeight) * 100) : 0;

      return { ...place, totalScore, confidencePct, breakdown };
    })
    .sort((a, b) => b.totalScore - a.totalScore || b.confidencePct - a.confidencePct);
}
