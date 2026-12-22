import { z } from 'zod';
import {
  DELIVERY_FREQUENCIES,
  DELIVERY_ZONE_STATUSES,
  ENQUIRY_KINDS,
  ENQUIRY_STATUSES,
  LAB_REPORT_STATUSES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  REVIEW_SOURCES,
  REVIEW_STATUSES,
} from '../enums';
import {
  PaginationQuerySchema,
  emptyToUndefined,
  indianMobile,
  optionalDate,
  optionalEmail,
  optionalEnum,
  optionalIndianMobile,
  optionalNumber,
  optionalStateCode,
  optionalText,
  requiredNumber,
  requiredText,
} from './common';

export const PUBLIC_PRODUCT_SLUGS = [
  'everyday-rice',
  'katarni-rice',
  'chana-dal',
  'tur-dal',
  'besan',
  'sattu',
  'makhana',
] as const;
export type PublicProductSlug = (typeof PUBLIC_PRODUCT_SLUGS)[number];

const pincodeRequired = () =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.replace(/\s+/g, '') : v),
    z
      .string({ message: 'Enter your 6-digit pincode' })
      .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit Indian pincode'),
  );

export const CreateEnquirySchema = z.object({
  kind: z.enum(ENQUIRY_KINDS),
  name: requiredText(120, 2),
  organisation: optionalText(160),
  phone: indianMobile(),
  email: optionalEmail(),
  stateCode: optionalStateCode(),
  district: optionalText(120),
  message: requiredText(2000, 10),
  /** Honeypot: real people leave this empty. */
  website: z.string().max(0).optional(),
});
export type CreateEnquiryInput = z.input<typeof CreateEnquirySchema>;

export const UpdateEnquirySchema = z.object({ status: z.enum(ENQUIRY_STATUSES) });

export const EnquiryQuerySchema = PaginationQuerySchema.extend({
  status: optionalEnum(ENQUIRY_STATUSES),
  kind: optionalEnum(ENQUIRY_KINDS),
});

export const LeadProductNeedSchema = z.object({
  slug: z.enum(PUBLIC_PRODUCT_SLUGS),
  monthlyQuantity: optionalNumber({ min: 0.1, max: 500 }),
  unit: z.enum(['kg', 'packs']).default('kg'),
});

/**
 * Single source of truth for the Lead popup, footer subscribe normalisation, and POST /public/leads.
 * Matches Section 9 & Section 11 of the Agahani landing page specification.
 */
export const CreateLeadSchema = z.object({
  pincode: pincodeRequired(),
  city: optionalText(120),
  state: optionalText(120),
  locality: requiredText(160, 2),
  gpsLat: optionalNumber({ min: -90, max: 90 }),
  gpsLng: optionalNumber({ min: -180, max: 180 }),
  products: z.array(LeadProductNeedSchema).min(1, 'Pick at least one staple').max(7),
  frequency: optionalEnum(DELIVERY_FREQUENCIES),
  note: optionalText(500),
  name: requiredText(80, 2),
  mobile: indianMobile(),
  email: optionalEmail(),
  contactConsent: z.boolean().refine((v) => v === true, {
    message: 'Please confirm Agahani may contact you about this request',
  }),
  whatsappConsent: z.boolean().default(false),
  source: z.enum(LEAD_SOURCES).default('POPUP'),
  utmSource: optionalText(120),
  utmMedium: optionalText(120),
  utmCampaign: optionalText(120),
  funnelEvents: z.array(z.string().trim().max(80)).max(20).optional(),
  turnstileToken: optionalText(2048),
  /** Honeypot: real people leave this empty. */
  website: z.string().max(0).optional(),
});
export type CreateLeadInput = z.input<typeof CreateLeadSchema>;
export type CreateLeadData = z.output<typeof CreateLeadSchema>;

export const FooterSubscribeSchema = z
  .object({
    contact: requiredText(160, 5),
    pincode: pincodeRequired(),
    whatsappConsent: z.boolean().default(false),
    utmSource: optionalText(120),
    utmMedium: optionalText(120),
    utmCampaign: optionalText(120),
    website: z.string().max(0).optional(),
  })
  .superRefine((d, ctx) => {
    const cleaned = d.contact.replace(/[\s()-]/g, '').replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '');
    const isMobile = /^[6-9]\d{9}$/.test(cleaned);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact.trim());
    if (!isMobile && !isEmail) {
      ctx.addIssue({
        code: 'custom',
        path: ['contact'],
        message: 'Enter a 10-digit Indian mobile number or a valid email',
      });
    }
  });
export type FooterSubscribeInput = z.input<typeof FooterSubscribeSchema>;

export const ServiceabilityQuerySchema = z.object({
  pincode: pincodeRequired(),
});

export const UpdateLeadSchema = z.object({
  status: optionalEnum(LEAD_STATUSES),
  assignedToId: z.preprocess(emptyToUndefined, z.string().min(1).max(40).nullable().optional()),
  note: optionalText(500),
});

export const LeadQuerySchema = PaginationQuerySchema.extend({
  status: optionalEnum(LEAD_STATUSES),
  source: optionalEnum(LEAD_SOURCES),
  serviceable: z.preprocess(
    (v) => (v === 'true' ? true : v === 'false' ? false : undefined),
    z.boolean().optional(),
  ),
});

export const DeliveryZoneSchema = z.object({
  pincode: pincodeRequired(),
  locality: requiredText(120, 2),
  localities: z.array(z.string().trim().min(1).max(120)).min(1).max(30),
  city: requiredText(120, 2).default('Jamshedpur'),
  state: requiredText(120, 2).default('Jharkhand'),
  status: z.enum(DELIVERY_ZONE_STATUSES),
  deliveryDays: z.array(z.string().trim().min(2).max(20)).max(7).default([]),
  orderCutoff: optionalText(120),
  minimumOrderInr: optionalNumber({ min: 0, max: 50_000 }),
  deliveryFeeInr: optionalNumber({ min: 0, max: 2000 }),
  isActive: z.boolean().default(true),
});

export const LabTestResultRowSchema = z.object({
  parameter: requiredText(140, 2),
  parameterHi: optionalText(140),
  method: requiredText(140, 2),
  result: requiredText(80, 1),
  fssaiLimit: requiredText(120, 1),
  passed: z.boolean(),
});

export const CreateLabReportSchema = z.object({
  batchCode: requiredText(40, 3),
  productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
  packSizeLabel: requiredText(40, 1),
  millingDate: optionalDate(),
  sourcingDistrict: requiredText(120, 2),
  sourcingFpo: optionalText(160),
  labName: requiredText(160, 2),
  nablCertNo: requiredText(80, 3),
  nablScopeUrl: optionalText(500),
  reportNumber: requiredText(80, 2),
  sampleDrawnOn: optionalDate(),
  reportIssuedOn: optionalDate(),
  results: z.array(LabTestResultRowSchema).min(1),
  summaryEn: requiredText(1200, 10),
  summaryHi: requiredText(1200, 10),
  pdfUrl: optionalText(500),
  status: z.enum(LAB_REPORT_STATUSES).default('DRAFT'),
  heldBackReason: optionalText(600),
  heldBackAction: optionalText(600),
});

export const PublicLabReportsQuerySchema = z.object({
  product: optionalEnum(PUBLIC_PRODUCT_SLUGS),
  month: optionalText(7),
  q: optionalText(40),
});

export const PublicReviewsQuerySchema = z.object({
  product: optionalEnum(PUBLIC_PRODUCT_SLUGS),
  sort: z.enum(['newest', 'highest', 'lowest']).default('newest'),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const CreateReviewSchema = z.object({
  customerName: requiredText(60, 2),
  locality: requiredText(80, 2),
  productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
  rating: requiredNumber({ min: 1, max: 5, int: true }),
  body: requiredText(1000, 5),
  bodyHi: optionalText(1000),
  photoUrl: optionalText(500),
  videoUrl: optionalText(500),
  source: z.enum(REVIEW_SOURCES).default('WHATSAPP_ORDER'),
  verifiedOrder: z.boolean().default(false),
  status: z.enum(REVIEW_STATUSES).default('PENDING'),
  replyText: optionalText(600),
  replyBy: optionalText(80),
});

export const CreateFarmerStorySchema = z.object({
  slug: requiredText(80, 2),
  farmerName: requiredText(120, 2),
  farmerNameHi: optionalText(120),
  villageOrBlock: requiredText(120, 2),
  district: requiredText(120, 2),
  stateCode: optionalStateCode(),
  cropLabel: requiredText(160, 2),
  cropLabelHi: optionalText(160),
  fpoName: requiredText(160, 2),
  quoteOriginal: requiredText(400, 5),
  quoteEn: requiredText(400, 5),
  checkedFact: requiredText(200, 5),
  checkedFactHi: optionalText(200),
  portraitUrl: optionalText(500),
  videoUrl: optionalText(500),
  consentSigned: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  sortOrder: optionalNumber({ min: 0, max: 1000, int: true }),
});

export const SPREADSHEET_PROVIDERS = ['GOOGLE_SHEETS', 'MICROSOFT_365', 'LOCAL_XLSX'] as const;
export type SpreadsheetProvider = (typeof SPREADSHEET_PROVIDERS)[number];

export const UpdateLeadSheetConfigSchema = z.object({
  provider: z.enum(SPREADSHEET_PROVIDERS).optional(),
  sheetUrl: z.string().max(400).optional(),
  sheetId: z.string().max(180).optional(),
  sheetTab: z.string().min(1).max(60).optional(),
  ms365TableName: z.string().min(1).max(80).optional(),
  autoSnapshotXlsx: z.boolean().optional(),
});
