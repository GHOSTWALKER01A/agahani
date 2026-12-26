import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACRES_PER_HECTARE,
  SendDirectMessageSchema,
  CreateFarmerSchema,
  CreateFpoSchema,
  CreateLabReportSchema,
  CreateLeadSchema,
  CreateProcurementLotSchema,
  CreateReviewSchema,
  CreateStoreSchema,
  PRODUCT_NAMES_BY_SLUG,
  UpdateAssistanceSchema,
  UpdateFarmerSchema,
  UpdateFpoSchema,
  UpdateLeadSheetConfigSchema,
  UpdatePayoutStatusSchema,
  UpdateProductSchema,
  UpdateRequestSchema,
  UpdateResourceTypeSchema,
  UpdateStoreSchema,
  analyzeParcelPolygon,
  buildVoronoiCells,
  calculateProcurementSettlement,
  computeFarmerInsights,
  computeFpoQualityScore,
  deviceMessageLink,
  formatInr,
  landholdingClassFromAcres,
  lookupDistrictGeo,
  normaliseQualityUnit,
  normalizeIndianMobile,
  parseParcelGeometryText,
  sanitizeCsvCell,
  sanitizeSpreadsheetCell,
  scoreWhereNextPlaces,
  stockHealth,
  type LatLngPoint,
} from '../dist/index.js';

describe('@agahani/shared schemas & business rules', () => {
  it('classifies landholding around 1 / 2 / 4 / 10 hectare boundaries', () => {
    assert.equal(landholdingClassFromAcres(2.0), 'MARGINAL');
    assert.equal(landholdingClassFromAcres(ACRES_PER_HECTARE * 1.0), 'SMALL');
    assert.equal(landholdingClassFromAcres(ACRES_PER_HECTARE * 2.0), 'SEMI_MEDIUM');
    assert.equal(landholdingClassFromAcres(ACRES_PER_HECTARE * 4.0), 'MEDIUM');
    assert.equal(landholdingClassFromAcres(ACRES_PER_HECTARE * 10.0), 'LARGE');
  });

  it('computes stock health accurately across OUT / CRITICAL / LOW / OK', () => {
    assert.equal(stockHealth(0, 100, 200), 'OUT');
    assert.equal(stockHealth(40, 100, 200), 'CRITICAL');
    assert.equal(stockHealth(80, 100, 200), 'LOW');
    assert.equal(stockHealth(150, 100, 200), 'LOW');
    assert.equal(stockHealth(250, 100, 200), 'OK');
  });

  it('prevents CSV formula injection on dangerous leading characters', () => {
    assert.equal(sanitizeCsvCell('=CMD|"/c calc"!A0'), '"\'=CMD|""/c calc""!A0"');
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('+919876543210'), "'+919876543210");
    assert.equal(sanitizeCsvCell('-100'), "'-100");
    assert.equal(sanitizeCsvCell('@admin'), "'@admin");
    assert.equal(sanitizeCsvCell('Sunita, Devi'), '"Sunita, Devi"');
    assert.equal(sanitizeCsvCell('Kadma'), 'Kadma');
  });

  it('formats INR with Indian digit grouping', () => {
    assert.equal(formatInr(1234567), '₹12,34,567');
  });

  it('validates CreateFarmerSchema and enforces land invariants', () => {
    const valid = CreateFarmerSchema.safeParse({
      firstName: 'Sunita',
      lastName: 'Devi',
      gender: 'FEMALE',
      phone: '9876543210',
      village: 'Chinia',
      block: 'Chinia',
      district: 'Garhwa',
      stateCode: 'JH',
      totalLandAcres: 3.5,
      cultivableLandAcres: 3.0,
      irrigatedLandAcres: 1.5,
      landOwnership: 'OWNED',
      consentGiven: true,
    });
    assert.equal(valid.success, true);

    const invalidLand = CreateFarmerSchema.safeParse({
      firstName: 'Sunita',
      gender: 'FEMALE',
      phone: '9876543210',
      village: 'Chinia',
      block: 'Chinia',
      district: 'Garhwa',
      stateCode: 'JH',
      totalLandAcres: 2.0,
      cultivableLandAcres: 4.0,
      landOwnership: 'OWNED',
      consentGiven: true,
    });
    assert.equal(invalidLand.success, false);
  });

  it('validates CreateFpoSchema and board/member constraints', () => {
    const valid = CreateFpoSchema.safeParse({
      name: 'Kaimur Katarni Producers Co',
      legalForm: 'PRODUCER_COMPANY',
      block: 'Chenari',
      district: 'Rohtas',
      stateCode: 'BR',
      chairpersonName: 'Ramnath Singh',
      chairpersonPhone: '9876501234',
      totalMembers: 420,
      womenMembers: 180,
      primaryCommodities: ['Katarni Paddy'],
    });
    assert.equal(valid.success, true);

    const badMembers = CreateFpoSchema.safeParse({
      name: 'Kaimur Katarni Producers Co',
      legalForm: 'PRODUCER_COMPANY',
      block: 'Chenari',
      district: 'Rohtas',
      stateCode: 'BR',
      chairpersonName: 'Ramnath Singh',
      chairpersonPhone: '9876501234',
      totalMembers: 100,
      womenMembers: 150,
      primaryCommodities: ['Katarni Paddy'],
    });
    assert.equal(badMembers.success, false);
  });

  it('validates CreateLeadSchema pincode + consent rules', () => {
    const ok = CreateLeadSchema.safeParse({
      source: 'POPUP',
      name: 'Meera Sinha',
      mobile: '9123456789',
      pincode: '831005',
      locality: 'Kadma, Jamshedpur',
      products: [{ slug: 'everyday-rice', monthlyQuantity: 5, unit: 'kg' }],
      contactConsent: true,
    });
    assert.equal(ok.success, true);

    const badPin = CreateLeadSchema.safeParse({
      source: 'POPUP',
      name: 'Meera Sinha',
      mobile: '9123456789',
      pincode: '8310',
      locality: 'Kadma',
      products: [{ slug: 'everyday-rice' }],
      contactConsent: true,
    });
    assert.equal(badPin.success, false);
  });

  it('requires either farmerId or fpoId on CreateProcurementLotSchema', () => {
    const missingSource = CreateProcurementLotSchema.safeParse({
      resourceTypeId: 'rt_1',
      storeId: 'st_1',
      grossWeightKg: 450,
      moisturePct: 12,
      mandiModalPerQtl: 4200,
    });
    assert.equal(missingSource.success, false);

    const validLot = CreateProcurementLotSchema.safeParse({
      farmerId: 'frm_1',
      resourceTypeId: 'rt_1',
      storeId: 'st_1',
      grossWeightKg: 450,
      moisturePct: 12,
      mandiModalPerQtl: 4200,
      agahaniPremiumPerQtl: 350,
      deductCreditInr: 500,
    });
    assert.equal(validLot.success, true);
  });

  it('computes procurement settlement deductions, 40% cap, and farmer benefit identically', () => {
    const clean = calculateProcurementSettlement({
      grossWeightKg: 1000,
      moisturePct: 14,
      foreignMatterPct: 2,
      mandiModalPerQtl: 4000,
      agahaniPremiumPerQtl: 400,
      deductCreditInr: 1000,
    });
    assert.equal(clean.netWeightKg, 970);
    assert.equal(clean.grossAmountInr, 42680);
    assert.equal(clean.qualityDeductionInr, 1320);
    assert.equal(clean.farmerBenefitInr, 3880);
    assert.equal(clean.netPayableInr, 41680);

    const capped = calculateProcurementSettlement({
      grossWeightKg: 100,
      moisturePct: 45,
      foreignMatterPct: 25,
      mandiModalPerQtl: 2000,
      agahaniPremiumPerQtl: 0,
      deductCreditInr: 5000,
    });
    assert.equal(capped.netWeightKg, 60);
    assert.equal(capped.grossAmountInr, 1200);
    assert.equal(capped.creditDeductedInr, 1200);
    assert.equal(capped.netPayableInr, 0);
  });

  it('validates CreateLabReportSchema and CreateReviewSchema public enums', () => {
    const lab = CreateLabReportSchema.safeParse({
      batchCode: 'AGH-2026-11-SER-04',
      productSlug: 'everyday-rice',
      packSizeLabel: '5 kg',
      sourcingDistrict: 'Rohtas',
      labName: 'SGS India Pvt Ltd',
      nablCertNo: 'TC-7842',
      reportNumber: 'RPT-001',
      results: [
        {
          parameter: 'Moisture',
          method: 'AOAC 925.10',
          result: '11.4%',
          fssaiLimit: '<= 14.0%',
          passed: true,
        },
      ],
      summaryEn: 'All tested parameters passed well below FSSAI tolerance.',
      summaryHi: 'सभी परीक्षण मानक सीमा के भीतर पास पाए गए।',
      status: 'PUBLISHED',
    });
    assert.equal(lab.success, true);

    const rev = CreateReviewSchema.safeParse({
      customerName: 'Anjali Verma',
      locality: 'Kadma',
      productSlug: 'katarni-rice',
      rating: 5,
      body: 'Clean aroma and zero broken husk in the 5 kg pack.',
      verifiedOrder: true,
      source: 'WHATSAPP_ORDER',
      status: 'APPROVED',
    });
    assert.equal(rev.success, true);
  });

  it('normalises Indian mobiles and checks polygon boundaries, self-intersections, KML & overlaps', () => {
    assert.equal(normalizeIndianMobile('+91 98765-43210'), '9876543210');
    assert.equal(normalizeIndianMobile('09876543210'), '9876543210');

    const sq: LatLngPoint[] = [
      [24.16, 83.8],
      [24.16, 83.8008],
      [24.1607, 83.8008],
      [24.1607, 83.8],
    ];
    const ok = analyzeParcelPolygon(sq);
    assert.equal(ok.valid, true);
    assert.ok(ok.areaAcres > 1 && ok.areaAcres < 2.2);

    const bowtie: LatLngPoint[] = [
      [24.16, 83.8],
      [24.1607, 83.8008],
      [24.1607, 83.8],
      [24.16, 83.8008],
    ];
    const badCross = analyzeParcelPolygon(bowtie);
    assert.equal(badCross.valid, false);
    assert.equal(badCross.selfIntersects, true);

    const tiny: LatLngPoint[] = [
      [24.16, 83.8],
      [24.16, 83.80001],
      [24.16001, 83.80001],
    ];
    const tinyResult = analyzeParcelPolygon(tiny);
    assert.equal(tinyResult.valid, false);

    const overlapping = analyzeParcelPolygon(sq, [{ farmerId: 'other-1', vertices: sq }]);
    assert.equal(overlapping.valid, true);
    assert.ok(overlapping.maxOverlapPct > 90);

    const kml =
      '<Polygon><coordinates>83.800,24.160,0 83.801,24.160,0 83.801,24.161,0</coordinates></Polygon>';
    assert.equal(parseParcelGeometryText(kml).length, 3);
  });

  it('computes transparent farmer loyalty segments and responds to weight changes', () => {
    const champion = computeFarmerInsights({
      landholdingClass: 'SMALL',
      totalLandAcres: 3,
      irrigatedLandAcres: 2,
      ownsTractor: false,
      hasOutstandingLoan: false,
      schemesCount: 1,
      incomeBand: 'FROM_1L_TO_2_5L',
      soldLastTwoSeasonsKg: 900,
      estimatedMarketableSurplusKg: 1000,
      seasonsSuppliedCount: 2,
      seasonsGrownTargetCropCount: 2,
      inactiveSeasonsCount: 0,
      committedKg: 500,
      deliveredAgainstCommitmentKg: 500,
      totalLotsCount: 3,
      passedIntakeLotsCount: 3,
      tookCredit: true,
      repaymentsOnTimeRatio: 1,
      engagementEventsCount: 4,
    });
    assert.equal(champion.segment, 'CHAMPION');
    assert.ok(champion.loyaltyScore >= 85);

    const newFarmer = computeFarmerInsights({
      landholdingClass: 'MARGINAL',
      totalLandAcres: 1.2,
      irrigatedLandAcres: 0.2,
      ownsTractor: false,
      hasOutstandingLoan: true,
      schemesCount: 0,
      incomeBand: 'UPTO_50K',
      soldLastTwoSeasonsKg: 0,
      estimatedMarketableSurplusKg: 400,
      seasonsSuppliedCount: 0,
      seasonsGrownTargetCropCount: 1,
      inactiveSeasonsCount: 0,
      committedKg: 0,
      deliveredAgainstCommitmentKg: 0,
      totalLotsCount: 0,
      passedIntakeLotsCount: 0,
      tookCredit: false,
      repaymentsOnTimeRatio: null,
      engagementEventsCount: 1,
    });
    assert.equal(newFarmer.segment, 'NEW');
    assert.equal(newFarmer.supportNeed, 'HIGH');
    assert.equal(newFarmer.lowConfidence, true);
  });

  it('normalises quality units, evaluates all 5 FPO bands, and gates red band for admin', () => {
    assert.equal(normaliseQualityUnit(5, 'ppb', 'µg/kg'), 5);
    assert.equal(normaliseQualityUnit(0.01, 'ppm', 'µg/kg'), 10);

    const trusted = computeFpoQualityScore(
      Array.from({ length: 5 }, () => ({ source: 'LAB', ageMonths: 2, failed: false })),
    );
    assert.equal(trusted.proposedBand, 'TRUSTED');

    const insufficient = computeFpoQualityScore([{ source: 'LAB', ageMonths: 1, failed: false }]);
    assert.equal(insufficient.proposedBand, 'INSUFFICIENT_DATA');

    const red = computeFpoQualityScore([
      { source: 'LAB', ageMonths: 1, failed: true, severity: 'CRITICAL' },
      { source: 'LAB', ageMonths: 2, failed: true, severity: 'CRITICAL' },
      { source: 'LAB', ageMonths: 3, failed: false },
    ]);
    assert.equal(red.proposedBand, 'HIGH_RISK');
    assert.equal(red.requiresAdminRedConfirm, true);
  });

  it('scores Where Next expansion places dynamically by weight and preserves confidence on missing data', () => {
    const places = [
      {
        areaCode: '831005',
        areaName: 'Kadma',
        indicators: {
          agahaniDemand: { value: 50, unit: 'leads', source: 'Agahani', year: 2026 },
          deliveryCost: { value: 90, unit: 'score', source: 'Routes', year: 2026 },
        },
      },
      {
        areaCode: '831004',
        areaName: 'Telco',
        indicators: {
          agahaniDemand: { value: 80, unit: 'leads', source: 'Agahani', year: 2026 },
          deliveryCost: { value: 20, unit: 'score', source: 'Routes', year: 2026 },
        },
      },
      {
        areaCode: '831001',
        areaName: 'Bistupur',
        indicators: {
          agahaniDemand: { value: 60, unit: 'leads', source: 'Agahani', year: 2026 },
        },
      },
    ];
    const byCost = scoreWhereNextPlaces(places, { agahaniDemand: 10, deliveryCost: 90 });
    assert.equal(byCost[0]?.areaCode, '831005');
    const byDemand = scoreWhereNextPlaces(places, { agahaniDemand: 90, deliveryCost: 10 });
    assert.equal(byDemand[0]?.areaCode, '831004');
    const bistupur = byCost.find((p) => p.areaCode === '831001');
    assert.equal(bistupur?.confidencePct, 10);
  });

  it('provides canonical product metadata, district geo lookup, Voronoi cells, spreadsheet sanitization, and shared DTO schemas', () => {
    assert.equal(PRODUCT_NAMES_BY_SLUG['everyday-rice']?.nameHi, 'रोज़ाना चावल');
    assert.equal(sanitizeSpreadsheetCell('\t=1+1'), "'\t=1+1");
    assert.equal(lookupDistrictGeo('Garhwa', 'JH')?.name, 'Garhwa');
    assert.equal(lookupDistrictGeo('Garhwa', 'BR'), undefined);

    const cells = buildVoronoiCells(
      [
        { name: 'A', x: 50, y: 100 },
        { name: 'B', x: 150, y: 100 },
      ],
      200,
      200,
    );
    assert.equal(cells.length, 2);
    assert.ok(cells[0]?.path.startsWith('M'));

    assert.equal(UpdatePayoutStatusSchema.safeParse({ payoutStatus: 'PAID' }).success, true);
    assert.equal(
      UpdateLeadSheetConfigSchema.safeParse({ provider: 'GOOGLE_SHEETS', sheetTab: 'Leads' })
        .success,
      true,
    );
  });

  it('PATCH schemas only carry the keys that were sent (no injected defaults)', () => {
    const cases: [string, { parse: (v: unknown) => unknown }, Record<string, unknown>][] = [
      ['farmer', UpdateFarmerSchema, { notes: 'x' }],
      ['fpo', UpdateFpoSchema, { notes: 'x' }],
      ['store', UpdateStoreSchema, { notes: 'x' }],
      ['request', UpdateRequestSchema, { priority: 'HIGH' }],
      ['assistance', UpdateAssistanceSchema, { notes: 'x' }],
      ['product', UpdateProductSchema, { description: 'x' }],
      ['resource type', UpdateResourceTypeSchema, { reorderLevel: 5 }],
    ];
    for (const [name, schema, input] of cases) {
      const { clearFields, ...rest } = schema.parse(input) as Record<string, unknown>;
      assert.deepEqual(rest, input, `${name} PATCH added keys it was not sent`);
      assert.ok(clearFields === undefined || (Array.isArray(clearFields) && !clearFields.length));
    }
    const created = CreateStoreSchema.parse({
      name: 'Kadma',
      type: 'DARK_STORE',
      addressLine: 'Main Road',
      city: 'Jamshedpur',
      district: 'East Singhbhum',
      stateCode: 'JH',
      latitude: 22.8,
      longitude: 86.2,
    });
    assert.equal(created.status, 'PLANNED', 'create schemas keep their defaults');
  });
});

describe('one-to-one contact', () => {
  it("fills in the number and the text for the staff member's own app", () => {
    const text = 'नमस्ते & 100% ready?';
    const whatsapp = new URL(deviceMessageLink('WHATSAPP', '9876543210', text));
    assert.equal(whatsapp.origin + whatsapp.pathname, 'https://wa.me/919876543210');
    assert.equal(whatsapp.searchParams.get('text'), text);
    assert.equal(deviceMessageLink('SMS', '9876543210', 'a&b'), 'sms:+919876543210?&body=a%26b');
  });

  it('refuses an empty message and an unknown channel', () => {
    const message = { party: 'FARMER', id: 'f1', channel: 'SMS', body: ' Hello ' };
    assert.equal(SendDirectMessageSchema.parse(message).body, 'Hello');
    assert.equal(SendDirectMessageSchema.safeParse({ ...message, body: '  ' }).success, false);
    assert.equal(
      SendDirectMessageSchema.safeParse({ ...message, channel: 'VOICE' }).success,
      false,
    );
  });
});
