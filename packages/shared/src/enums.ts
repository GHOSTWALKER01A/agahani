/**
 * Every enum here is mirrored 1:1 by a Prisma enum in apps/api/prisma/schema.prisma.
 * Keep the string values identical — Zod validates them, Prisma stores them.
 */

// ---------- People & access ----------
export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'FIELD_OFFICER', 'VIEWER'] as const;
export const OTP_CHANNELS = ['EMAIL', 'SMS'] as const;

// ---------- Farmer profile ----------
export const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;
/** Optional; collected only where a government scheme's eligibility depends on it. */
export const SOCIAL_CATEGORIES = ['GENERAL', 'OBC', 'SC', 'ST', 'EWS'] as const;
export const EDUCATION_LEVELS = [
  'NONE',
  'PRIMARY',
  'MIDDLE',
  'SECONDARY',
  'HIGHER_SECONDARY',
  'GRADUATE',
  'POST_GRADUATE',
] as const;
export const LANGUAGES = [
  'HINDI',
  'ENGLISH',
  'MAITHILI',
  'BHOJPURI',
  'MAGAHI',
  'ANGIKA',
  'BAJJIKA',
  'NAGPURI',
  'KHORTHA',
  'SANTHALI',
  'KURUKH',
  'HO',
  'MUNDARI',
  'BENGALI',
  'ODIA',
  'URDU',
  'CHHATTISGARHI',
] as const;
/** Agriculture Census landholding classes (hectares). Computed by the API from total land. */
export const LANDHOLDING_CLASSES = ['MARGINAL', 'SMALL', 'SEMI_MEDIUM', 'MEDIUM', 'LARGE'] as const;
export const LAND_OWNERSHIP = [
  'OWNED',
  'LEASED_IN',
  'SHARECROPPED',
  'MIXED',
  'TENANT_LANDLESS',
] as const;
export const SOIL_TYPES = [
  'ALLUVIAL',
  'BLACK',
  'RED',
  'LATERITE',
  'SANDY',
  'CLAYEY',
  'LOAMY',
  'SANDY_LOAM',
  'CLAY_LOAM',
] as const;
export const IRRIGATION_SOURCES = [
  'CANAL',
  'TUBEWELL',
  'BOREWELL',
  'OPEN_WELL',
  'POND_TANK',
  'RIVER_LIFT',
  'CHECK_DAM',
  'DRIP',
  'SPRINKLER',
  'RAINFED',
] as const;
export const FARMING_PRACTICES = [
  'CONVENTIONAL',
  'INTEGRATED',
  'NATURAL',
  'ORGANIC_IN_CONVERSION',
  'ORGANIC_CERTIFIED',
] as const;
export const SEASONS = ['KHARIF', 'RABI', 'ZAID', 'PERENNIAL'] as const;
export const GOVT_SCHEMES = [
  'PM_KISAN',
  'PMFBY',
  'KCC',
  'SOIL_HEALTH_CARD',
  'PM_KUSUM',
  'PMKSY',
  'E_NAM',
  'PKVY',
  'RKVY',
  'STATE_INPUT_SUBSIDY',
] as const;
export const INCOME_BANDS = [
  'UPTO_50K',
  'FROM_50K_TO_1L',
  'FROM_1L_TO_2_5L',
  'FROM_2_5L_TO_5L',
  'ABOVE_5L',
] as const;
export const FARMER_STATUSES = ['PROSPECT', 'ONBOARDED', 'ACTIVE', 'INACTIVE'] as const;
export const ONBOARDING_SOURCES = [
  'FIELD_VISIT',
  'FPO_REFERRAL',
  'FARMER_REFERRAL',
  'CAMPAIGN',
  'KVK_EVENT',
  'WALK_IN',
  'SELF_REGISTERED',
] as const;
/** How DPDP Act 2023 consent was captured. */
export const CONSENT_METHODS = ['WRITTEN_FORM', 'VERBAL_RECORDED', 'OTP_VERIFIED'] as const;

// ---------- FPO ----------
export const FPO_LEGAL_FORMS = [
  'PRODUCER_COMPANY',
  'COOPERATIVE_SOCIETY',
  'SOCIETY',
  'TRUST',
  'OTHER',
] as const;
export const FPO_PROMOTION_SCHEMES = [
  'CSS_10K_FPO',
  'NABARD',
  'SFAC',
  'NCDC',
  'STATE_GOVT',
  'NGO_CSR',
  'SELF_PROMOTED',
] as const;
export const PARTNERSHIP_STATUSES = [
  'PROSPECT',
  'IN_DISCUSSION',
  'SAMPLING',
  'MOU_SIGNED',
  'ACTIVE',
  'PAUSED',
  'ENDED',
] as const;

// ---------- Stores ----------
export const STORE_TYPES = [
  'FLAGSHIP',
  'EXPERIENCE_CENTRE',
  'FRANCHISE',
  'SHOP_IN_SHOP',
  'DARK_STORE',
  'MILLING_UNIT',
  'WAREHOUSE',
] as const;
export const STORE_STATUSES = [
  'PLANNED',
  'UNDER_SETUP',
  'OPERATIONAL',
  'TEMPORARILY_CLOSED',
  'CLOSED',
] as const;

// ---------- Requests ----------
export const REQUEST_KINDS = ['ISSUE', 'REQUIREMENT'] as const;
export const REQUEST_CATEGORIES = [
  'SEEDS',
  'FERTILIZER',
  'CROP_PROTECTION',
  'EQUIPMENT',
  'IRRIGATION',
  'CREDIT',
  'INSURANCE',
  'SELL_PRODUCE',
  'STORAGE',
  'TRANSPORT',
  'SOIL_TESTING',
  'PEST_DISEASE',
  'TRAINING',
  'GOVT_SCHEME',
  'PAYMENT',
  'QUALITY_DISPUTE',
  'OTHER',
] as const;
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const REQUEST_STATUSES = [
  'OPEN',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'ON_HOLD',
  'RESOLVED',
  'REJECTED',
  'CLOSED',
] as const;
export const REQUEST_CHANNELS = [
  'FIELD_VISIT',
  'PHONE_CALL',
  'WHATSAPP',
  'SMS',
  'FPO_MEETING',
  'WALK_IN',
  'WEB',
] as const;
export const REQUEST_EVENT_TYPES = [
  'CREATED',
  'STATUS_CHANGED',
  'ASSIGNED',
  'COMMENT',
  'ASSISTANCE_LINKED',
  'UPDATED',
] as const;

// ---------- Assistance (help delivered) ----------
/** In-kind = material delivered; Economic = money moved to the farmer; Service = know-how or facilitation. */
export const ASSISTANCE_NATURES = ['IN_KIND', 'ECONOMIC', 'SERVICE'] as const;
export const ASSISTANCE_TYPES = [
  'SEED_SUPPLY',
  'FERTILIZER_SUPPLY',
  'CROP_PROTECTION_SUPPLY',
  'EQUIPMENT_SUPPORT',
  'INPUT_CREDIT',
  'CASH_ADVANCE',
  'PRICE_PREMIUM',
  'ASSURED_PROCUREMENT',
  'TRANSPORT_SUPPORT',
  'STORAGE_SUPPORT',
  'SOIL_TESTING',
  'TRAINING',
  'ADVISORY',
  'SCHEME_FACILITATION',
  'INSURANCE_FACILITATION',
  'OTHER',
] as const;
export const ASSISTANCE_STATUSES = [
  'PLANNED',
  'APPROVED',
  'DELIVERED',
  'VERIFIED',
  'CANCELLED',
] as const;
export const REPAYMENT_STATUSES = [
  'NOT_APPLICABLE',
  'DUE',
  'PARTIALLY_REPAID',
  'REPAID',
  'OVERDUE',
  'WRITTEN_OFF',
] as const;
export const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER', 'PRODUCE_ADJUSTMENT'] as const;

// ---------- Resources (what Agahani buys, mills and sells) ----------
export const UNITS = ['KG', 'QUINTAL', 'TONNE', 'PACKET', 'BAG'] as const;
export const RESOURCE_STAGES = ['RAW', 'PROCESSED', 'PACKED'] as const;
export const GI_INDICATIONS = ['NONE', 'KATARNI_RICE', 'MITHILA_MAKHANA'] as const;
export const STOCK_MOVEMENT_TYPES = [
  'INWARD_FARMER',
  'INWARD_FPO',
  'INWARD_OTHER',
  'PROCESSING_OUTPUT',
  'RETURN_IN',
  'ADJUSTMENT_IN',
  'PROCESSING_CONSUMED',
  'SALE',
  'SAMPLE',
  'WASTAGE',
  'ADJUSTMENT_OUT',
] as const;
export const PRICE_SOURCES = [
  'AGMARKNET',
  'ENAM',
  'MANDI_VISIT',
  'FPO_QUOTE',
  'TRADER_QUOTE',
  'MANUAL',
] as const;

// ---------- Public web ----------
export const ENQUIRY_KINDS = ['FPO', 'FARMER', 'RETAIL_PARTNER', 'CUSTOMER', 'OTHER'] as const;
export const ENQUIRY_STATUSES = ['NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'] as const;
export const LEAD_SOURCES = [
  'POPUP',
  'FOOTER_SUBSCRIBE',
  'WAITLIST',
  'PRODUCT_CARD',
  'WHATSAPP',
] as const;
export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'ACTIVE_HOUSEHOLD',
  'WAITLISTED',
  'ARCHIVED',
] as const;
export const DELIVERY_FREQUENCIES = ['WEEKLY', 'FORTNIGHTLY', 'MONTHLY'] as const;
export const DELIVERY_ZONE_STATUSES = ['LIVE', 'COMING_SOON'] as const;
export const LAB_REPORT_STATUSES = ['DRAFT', 'PUBLISHED', 'HELD_BACK'] as const;
export const REVIEW_SOURCES = ['WHATSAPP_ORDER', 'STORE_QR', 'GOOGLE', 'VIDEO'] as const;
export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'HIDDEN'] as const;

// ---------- DPDP, Supply chain & Bulk import ----------
export const DATA_SUBJECT_REQUEST_TYPES = [
  'ACCESS',
  'CORRECTION',
  'ERASURE',
  'WITHDRAW_CONSENT',
] as const;
export const DATA_SUBJECT_REQUEST_STATUSES = [
  'RECEIVED',
  'IN_REVIEW',
  'COMPLETED',
  'REJECTED',
] as const;
export const IMPORT_ENTITY_TYPES = ['FARMER', 'FPO'] as const;
export const BATCH_STAGES = ['RAW_LOT', 'MILLED_LOT', 'PACKED_LOT'] as const;
export const PROCUREMENT_PAYOUT_STATUSES = ['PENDING', 'APPROVED', 'PAID'] as const;

// ---------- Geography, Messaging, Parcels & AI Insights (Spec v2) ----------
export const REGION_LEVELS = ['STATE', 'DISTRICT', 'BLOCK', 'GRAM_PANCHAYAT', 'VILLAGE'] as const;
export const PHONE_OWNERS = ['SELF', 'SPOUSE', 'SON', 'DAUGHTER', 'OTHER'] as const;
export const FARMER_LOCATION_TYPES = ['HOME', 'FARM', 'PICKUP'] as const;
export const LOCATION_CAPTURE_SOURCES = [
  'OFFICER_GPS',
  'WHATSAPP_PIN',
  'FARMER_LINK',
  'SATELLITE_PIN',
  'MANUAL',
] as const;
export const PARCEL_METHODS = ['DRAWN', 'WALKED', 'KML_IMPORT', 'GEOJSON_IMPORT'] as const;
export const PARCEL_TENURES = ['OWNED', 'LEASED_IN', 'SHARECROPPED'] as const;
export const LOYALTY_SEGMENTS = [
  'CHAMPION',
  'RISING',
  'AT_RISK',
  'OCCASIONAL',
  'NEW',
  'DORMANT',
] as const;
export const SUPPORT_NEED_LEVELS = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const FPO_QUALITY_BANDS = [
  'TRUSTED',
  'GOOD',
  'WATCH',
  'HIGH_RISK',
  'INSUFFICIENT_DATA',
] as const;
export const QUALITY_SEVERITIES = ['CRITICAL', 'MAJOR', 'MINOR'] as const;
export const DOCUMENT_REVIEW_STATUSES = ['PENDING_REVIEW', 'CONFIRMED', 'CONCERN_RAISED'] as const;
export const BROADCAST_CHANNELS = ['WHATSAPP', 'SMS', 'VOICE'] as const;
/** Who a staff member can call or message from a dashboard row. CUSTOMER is a household lead. */
export const CONTACT_PARTIES = ['FARMER', 'CUSTOMER'] as const;
export const MESSAGE_CHANNELS = ['WHATSAPP', 'SMS'] as const;
export const BROADCAST_STATUSES = [
  'DRAFT',
  'PENDING_SECOND_APPROVAL',
  'SCHEDULED',
  'SENDING',
  'COMPLETED',
  'CANCELLED',
] as const;
export const WHERE_NEXT_MODES = ['SELL', 'SOURCE'] as const;
export const AI_TASK_TYPES = [
  'LAB_EXTRACT',
  'PRICE_DRAFT',
  'FARMER_EXPLAIN',
  'WEEKLY_SUMMARY',
  'WHERE_NEXT_ASK',
] as const;

// ---------- Derived types ----------
export type Role = (typeof ROLES)[number];
export type OtpChannel = (typeof OTP_CHANNELS)[number];
export type Gender = (typeof GENDERS)[number];
export type SocialCategory = (typeof SOCIAL_CATEGORIES)[number];
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export type Language = (typeof LANGUAGES)[number];
export type LandholdingClass = (typeof LANDHOLDING_CLASSES)[number];
export type LandOwnership = (typeof LAND_OWNERSHIP)[number];
export type SoilType = (typeof SOIL_TYPES)[number];
export type IrrigationSource = (typeof IRRIGATION_SOURCES)[number];
export type FarmingPractice = (typeof FARMING_PRACTICES)[number];
export type Season = (typeof SEASONS)[number];
export type GovtScheme = (typeof GOVT_SCHEMES)[number];
export type IncomeBand = (typeof INCOME_BANDS)[number];
export type FarmerStatus = (typeof FARMER_STATUSES)[number];
export type OnboardingSource = (typeof ONBOARDING_SOURCES)[number];
export type ConsentMethod = (typeof CONSENT_METHODS)[number];
export type FpoLegalForm = (typeof FPO_LEGAL_FORMS)[number];
export type FpoPromotionScheme = (typeof FPO_PROMOTION_SCHEMES)[number];
export type PartnershipStatus = (typeof PARTNERSHIP_STATUSES)[number];
export type StoreType = (typeof STORE_TYPES)[number];
export type StoreStatus = (typeof STORE_STATUSES)[number];
export type RequestKind = (typeof REQUEST_KINDS)[number];
export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type RequestChannel = (typeof REQUEST_CHANNELS)[number];
export type RequestEventType = (typeof REQUEST_EVENT_TYPES)[number];
export type AssistanceNature = (typeof ASSISTANCE_NATURES)[number];
export type AssistanceType = (typeof ASSISTANCE_TYPES)[number];
export type AssistanceStatus = (typeof ASSISTANCE_STATUSES)[number];
export type RepaymentStatus = (typeof REPAYMENT_STATUSES)[number];
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export type Unit = (typeof UNITS)[number];
export type ResourceStage = (typeof RESOURCE_STAGES)[number];
export type GiIndication = (typeof GI_INDICATIONS)[number];
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];
export type PriceSource = (typeof PRICE_SOURCES)[number];
export type EnquiryKind = (typeof ENQUIRY_KINDS)[number];
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type DeliveryFrequency = (typeof DELIVERY_FREQUENCIES)[number];
export type DeliveryZoneStatus = (typeof DELIVERY_ZONE_STATUSES)[number];
export type LabReportStatus = (typeof LAB_REPORT_STATUSES)[number];
export type ReviewSource = (typeof REVIEW_SOURCES)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type DataSubjectRequestType = (typeof DATA_SUBJECT_REQUEST_TYPES)[number];
export type DataSubjectRequestStatus = (typeof DATA_SUBJECT_REQUEST_STATUSES)[number];
export type ImportEntityType = (typeof IMPORT_ENTITY_TYPES)[number];
export type BatchStage = (typeof BATCH_STAGES)[number];
export type ProcurementPayoutStatus = (typeof PROCUREMENT_PAYOUT_STATUSES)[number];
export type RegionLevel = (typeof REGION_LEVELS)[number];
export type PhoneOwner = (typeof PHONE_OWNERS)[number];
export type FarmerLocationType = (typeof FARMER_LOCATION_TYPES)[number];
export type LocationCaptureSource = (typeof LOCATION_CAPTURE_SOURCES)[number];
export type ParcelMethod = (typeof PARCEL_METHODS)[number];
export type ParcelTenure = (typeof PARCEL_TENURES)[number];
export type LoyaltySegment = (typeof LOYALTY_SEGMENTS)[number];
export type SupportNeedLevel = (typeof SUPPORT_NEED_LEVELS)[number];
export type FpoQualityBand = (typeof FPO_QUALITY_BANDS)[number];
export type QualitySeverity = (typeof QUALITY_SEVERITIES)[number];
export type DocumentReviewStatus = (typeof DOCUMENT_REVIEW_STATUSES)[number];
export type BroadcastChannel = (typeof BROADCAST_CHANNELS)[number];
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number];
export type ContactParty = (typeof CONTACT_PARTIES)[number];
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];
export type WhereNextMode = (typeof WHERE_NEXT_MODES)[number];
export type AiTaskType = (typeof AI_TASK_TYPES)[number];
