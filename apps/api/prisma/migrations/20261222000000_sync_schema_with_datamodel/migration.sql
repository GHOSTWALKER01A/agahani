-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('POPUP', 'FOOTER_SUBSCRIBE', 'WAITLIST', 'PRODUCT_CARD', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'ACTIVE_HOUSEHOLD', 'WAITLISTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "DeliveryFrequency" AS ENUM ('WEEKLY', 'FORTNIGHTLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "DeliveryZoneStatus" AS ENUM ('LIVE', 'COMING_SOON');

-- CreateEnum
CREATE TYPE "LabReportStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HELD_BACK');

-- CreateEnum
CREATE TYPE "ReviewSource" AS ENUM ('WHATSAPP_ORDER', 'STORE_QR', 'GOOGLE', 'VIDEO');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "DataSubjectRequestType" AS ENUM ('ACCESS', 'CORRECTION', 'ERASURE', 'WITHDRAW_CONSENT');

-- CreateEnum
CREATE TYPE "DataSubjectRequestStatus" AS ENUM ('RECEIVED', 'IN_REVIEW', 'COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ImportEntityType" AS ENUM ('FARMER', 'FPO');

-- CreateEnum
CREATE TYPE "BatchStage" AS ENUM ('RAW_LOT', 'MILLED_LOT', 'PACKED_LOT');

-- CreateEnum
CREATE TYPE "ProcurementPayoutStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID');

-- CreateEnum
CREATE TYPE "RegionLevel" AS ENUM ('STATE', 'DISTRICT', 'BLOCK', 'GRAM_PANCHAYAT', 'VILLAGE');

-- CreateEnum
CREATE TYPE "PhoneOwner" AS ENUM ('SELF', 'SPOUSE', 'SON', 'DAUGHTER', 'OTHER');

-- CreateEnum
CREATE TYPE "FarmerLocationType" AS ENUM ('HOME', 'FARM', 'PICKUP');

-- CreateEnum
CREATE TYPE "LocationCaptureSource" AS ENUM ('OFFICER_GPS', 'WHATSAPP_PIN', 'FARMER_LINK', 'SATELLITE_PIN', 'MANUAL');

-- CreateEnum
CREATE TYPE "ParcelMethod" AS ENUM ('DRAWN', 'WALKED', 'KML_IMPORT', 'GEOJSON_IMPORT');

-- CreateEnum
CREATE TYPE "ParcelTenure" AS ENUM ('OWNED', 'LEASED_IN', 'SHARECROPPED');

-- CreateEnum
CREATE TYPE "LoyaltySegment" AS ENUM ('CHAMPION', 'RISING', 'AT_RISK', 'OCCASIONAL', 'NEW', 'DORMANT');

-- CreateEnum
CREATE TYPE "SupportNeedLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "FpoQualityBand" AS ENUM ('TRUSTED', 'GOOD', 'WATCH', 'HIGH_RISK', 'INSUFFICIENT_DATA');

-- CreateEnum
CREATE TYPE "QualitySeverity" AS ENUM ('CRITICAL', 'MAJOR', 'MINOR');

-- CreateEnum
CREATE TYPE "DocumentReviewStatus" AS ENUM ('PENDING_REVIEW', 'CONFIRMED', 'CONCERN_RAISED');

-- CreateEnum
CREATE TYPE "BroadcastChannel" AS ENUM ('WHATSAPP', 'SMS', 'VOICE');

-- CreateEnum
CREATE TYPE "BroadcastStatus" AS ENUM ('DRAFT', 'PENDING_SECOND_APPROVAL', 'SCHEDULED', 'SENDING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WhereNextMode" AS ENUM ('SELL', 'SOURCE');

-- CreateEnum
CREATE TYPE "AiTaskType" AS ENUM ('LAB_EXTRACT', 'PRICE_DRAFT', 'FARMER_EXPLAIN', 'WEEKLY_SUMMARY', 'WHERE_NEXT_ASK');

-- DropIndex
DROP INDEX "farmers_phone_key";

-- AlterTable
ALTER TABLE "farmers" ADD COLUMN     "blockId" TEXT,
ADD COLUMN     "consentLanguage" "Language" NOT NULL DEFAULT 'HINDI',
ADD COLUMN     "consentNoticeVersion" TEXT NOT NULL DEFAULT 'v1.0',
ADD COLUMN     "loyaltyScore" INTEGER,
ADD COLUMN     "loyaltySegment" "LoyaltySegment" NOT NULL DEFAULT 'NEW',
ADD COLUMN     "phoneOwner" "PhoneOwner" NOT NULL DEFAULT 'SELF',
ADD COLUMN     "retainUntil" TIMESTAMP(3),
ADD COLUMN     "supportNeed" "SupportNeedLevel",
ADD COLUMN     "villageId" TEXT,
ADD COLUMN     "withdrawnAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "fpos" ADD COLUMN     "blockId" TEXT,
ADD COLUMN     "documentUnderReview" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "qualityBand" "FpoQualityBand" NOT NULL DEFAULT 'INSUFFICIENT_DATA',
ADD COLUMN     "qualityScore" INTEGER,
ADD COLUMN     "villageId" TEXT;

-- CreateTable
CREATE TABLE "delivery_zones" (
    "id" TEXT NOT NULL,
    "pincode" CHAR(6) NOT NULL,
    "locality" TEXT NOT NULL,
    "localities" TEXT[],
    "city" TEXT NOT NULL DEFAULT 'Jamshedpur',
    "state" TEXT NOT NULL DEFAULT 'Jharkhand',
    "status" "DeliveryZoneStatus" NOT NULL DEFAULT 'COMING_SOON',
    "deliveryDays" TEXT[],
    "orderCutoff" TEXT,
    "minimumOrderInr" DECIMAL(10,2),
    "deliveryFeeInr" DECIMAL(10,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "source" "LeadSource" NOT NULL DEFAULT 'POPUP',
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "pincode" CHAR(6) NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "locality" TEXT NOT NULL,
    "gpsLat" DECIMAL(9,6),
    "gpsLng" DECIMAL(9,6),
    "serviceable" BOOLEAN NOT NULL DEFAULT false,
    "products" JSONB NOT NULL,
    "frequency" "DeliveryFrequency",
    "note" TEXT,
    "contactConsent" BOOLEAN NOT NULL DEFAULT false,
    "contactConsentAt" TIMESTAMP(3) NOT NULL,
    "whatsappConsent" BOOLEAN NOT NULL DEFAULT false,
    "whatsappConsentAt" TIMESTAMP(3),
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "funnelEvents" TEXT[],
    "sheetSyncStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "sheetSyncAttempts" INTEGER NOT NULL DEFAULT 0,
    "sheetRowNumber" INTEGER,
    "sheetSyncError" TEXT,
    "assignedToId" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_reports" (
    "id" TEXT NOT NULL,
    "batchCode" TEXT NOT NULL,
    "productSlug" TEXT NOT NULL,
    "packSizeLabel" TEXT NOT NULL,
    "millingDate" DATE NOT NULL,
    "sourcingDistrict" TEXT NOT NULL,
    "sourcingFpo" TEXT,
    "labName" TEXT NOT NULL,
    "nablCertNo" TEXT NOT NULL,
    "nablScopeUrl" TEXT,
    "reportNumber" TEXT NOT NULL,
    "sampleDrawnOn" DATE NOT NULL,
    "reportIssuedOn" DATE NOT NULL,
    "results" JSONB NOT NULL,
    "summaryEn" TEXT NOT NULL,
    "summaryHi" TEXT NOT NULL,
    "pdfUrl" TEXT,
    "status" "LabReportStatus" NOT NULL DEFAULT 'DRAFT',
    "heldBackReason" TEXT,
    "heldBackAction" TEXT,
    "harvestSeasonLabel" TEXT,
    "collectedOn" DATE,
    "checkedOn" DATE,
    "packedOn" DATE,
    "firstSoldOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "locality" TEXT NOT NULL,
    "productSlug" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "bodyHi" TEXT,
    "photoUrl" TEXT,
    "videoUrl" TEXT,
    "source" "ReviewSource" NOT NULL DEFAULT 'WHATSAPP_ORDER',
    "verifiedOrder" BOOLEAN NOT NULL DEFAULT false,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "replyText" TEXT,
    "replyBy" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_stories" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "farmerName" TEXT NOT NULL,
    "farmerNameHi" TEXT,
    "villageOrBlock" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "cropLabel" TEXT NOT NULL,
    "cropLabelHi" TEXT,
    "fpoName" TEXT NOT NULL,
    "quoteOriginal" TEXT NOT NULL,
    "quoteEn" TEXT NOT NULL,
    "checkedFact" TEXT NOT NULL,
    "checkedFactHi" TEXT,
    "portraitUrl" TEXT NOT NULL,
    "videoUrl" TEXT,
    "consentSigned" BOOLEAN NOT NULL DEFAULT false,
    "withdrawnAt" TIMESTAMP(3),
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmer_stories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "key" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "userId" TEXT,
    "statusCode" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "consent_history" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "noticeVersion" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "method" "ConsentMethod" NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_subject_requests" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "type" "DataSubjectRequestType" NOT NULL,
    "status" "DataSubjectRequestStatus" NOT NULL DEFAULT 'RECEIVED',
    "notes" TEXT,
    "outcome" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "handledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_subject_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_logs" (
    "id" TEXT NOT NULL,
    "entity" "ImportEntityType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "totalRows" INTEGER NOT NULL,
    "readyRows" INTEGER NOT NULL,
    "duplicateRows" INTEGER NOT NULL,
    "invalidRows" INTEGER NOT NULL,
    "importedRows" INTEGER NOT NULL,
    "errors" JSONB,
    "importedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_balances" (
    "id" TEXT NOT NULL,
    "resourceTypeId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" TEXT NOT NULL,
    "batchCode" TEXT NOT NULL,
    "stage" "BatchStage" NOT NULL DEFAULT 'RAW_LOT',
    "resourceTypeId" TEXT NOT NULL,
    "storeId" TEXT,
    "parentBatchId" TEXT,
    "farmerId" TEXT,
    "fpoId" TEXT,
    "quantityKg" DECIMAL(14,3) NOT NULL,
    "millingDate" DATE,
    "millingYieldPct" DECIMAL(5,2),
    "unitCostInr" DECIMAL(12,2),
    "giEligible" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_lots" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "farmerId" TEXT,
    "fpoId" TEXT,
    "resourceTypeId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "batchId" TEXT,
    "grossWeightKg" DECIMAL(14,3) NOT NULL,
    "moisturePct" DECIMAL(5,2) NOT NULL,
    "foreignMatterPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "brokenGrainsPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "netWeightKg" DECIMAL(14,3) NOT NULL,
    "mandiModalPerQtl" DECIMAL(12,2) NOT NULL,
    "agahaniPremiumPerQtl" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "qualityDeductionInr" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grossAmountInr" DECIMAL(14,2) NOT NULL,
    "creditDeductedInr" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPayableInr" DECIMAL(14,2) NOT NULL,
    "payoutStatus" "ProcurementPayoutStatus" NOT NULL DEFAULT 'PENDING',
    "assistanceId" TEXT,
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procurement_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regions" (
    "id" TEXT NOT NULL,
    "level" "RegionLevel" NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "lgdCode" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "parentId" TEXT,
    "centroidLat" DECIMAL(9,6),
    "centroidLng" DECIMAL(9,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mandis" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "agmarknetName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mandis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_mandis" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "mandiId" TEXT NOT NULL,
    "distanceKm" DECIMAL(8,2) NOT NULL,
    "distanceMode" TEXT NOT NULL DEFAULT 'HAVERSINE',
    "rank" INTEGER NOT NULL,
    "cachedUntil" TIMESTAMP(3),
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farmer_mandis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_points" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fpoId" TEXT,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "officer_territories" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "district" TEXT NOT NULL,
    "block" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "officer_territories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_locations" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "type" "FarmerLocationType" NOT NULL DEFAULT 'FARM',
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "accuracyMeters" DECIMAL(8,2),
    "source" "LocationCaptureSource" NOT NULL DEFAULT 'OFFICER_GPS',
    "lowAccuracyReason" TEXT,
    "photoUrl" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),
    "flaggedForReview" BOOLEAN NOT NULL DEFAULT false,
    "flagReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farmer_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location_requests" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "type" "FarmerLocationType" NOT NULL DEFAULT 'FARM',
    "tokenHash" TEXT NOT NULL,
    "channel" "BroadcastChannel" NOT NULL DEFAULT 'WHATSAPP',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "location_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_parcels" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "khasraNo" TEXT,
    "tenure" "ParcelTenure" NOT NULL DEFAULT 'OWNED',
    "cropNames" TEXT[],
    "method" "ParcelMethod" NOT NULL DEFAULT 'WALKED',
    "accuracyMeters" DECIMAL(8,2),
    "vertices" JSONB NOT NULL,
    "centroidLat" DECIMAL(9,6) NOT NULL,
    "centroidLng" DECIMAL(9,6) NOT NULL,
    "areaAcres" DECIMAL(10,3) NOT NULL,
    "areaHectares" DECIMAL(10,3) NOT NULL,
    "localUnits" DECIMAL(10,3) NOT NULL,
    "localUnitName" TEXT NOT NULL DEFAULT 'Bigha',
    "overlapsFlag" BOOLEAN NOT NULL DEFAULT false,
    "overlapPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "flaggedReason" TEXT,
    "capturedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_parcels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_parcel_history" (
    "id" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "oldVertices" JSONB NOT NULL,
    "areaAcres" DECIMAL(10,3) NOT NULL,
    "changedById" TEXT,
    "reason" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farm_parcel_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_preferences" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "whatsappOptIn" BOOLEAN NOT NULL DEFAULT true,
    "smsOptIn" BOOLEAN NOT NULL DEFAULT true,
    "voiceOptIn" BOOLEAN NOT NULL DEFAULT false,
    "language" "Language" NOT NULL DEFAULT 'HINDI',
    "optInSource" TEXT NOT NULL DEFAULT 'ONBOARDING',
    "optOutAt" TIMESTAMP(3),
    "lastMessagedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communication_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" "BroadcastChannel" NOT NULL,
    "language" "Language" NOT NULL DEFAULT 'HINDI',
    "providerTemplateId" TEXT,
    "dltTemplateId" TEXT,
    "body" TEXT NOT NULL,
    "variables" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "broadcasts" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'MARKET_PRICE_UPDATE',
    "filters" JSONB NOT NULL,
    "channel" "BroadcastChannel" NOT NULL DEFAULT 'WHATSAPP',
    "templateId" TEXT,
    "status" "BroadcastStatus" NOT NULL DEFAULT 'DRAFT',
    "totalRecipients" INTEGER NOT NULL DEFAULT 0,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "deliveredCount" INTEGER NOT NULL DEFAULT 0,
    "readCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "optOutCount" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostInr" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "actualCostInr" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "requiresSecondApproval" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "approvedById" TEXT,
    "secondApprovedById" TEXT,
    "scheduledFor" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broadcasts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "broadcast_recipients" (
    "id" TEXT NOT NULL,
    "broadcastId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "regionKey" TEXT NOT NULL,
    "channel" "BroadcastChannel" NOT NULL,
    "renderedText" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "errorReason" TEXT,
    "costInr" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "repliedText" TEXT,
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broadcast_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbound_messages" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT,
    "fromPhone" TEXT NOT NULL,
    "channel" "BroadcastChannel" NOT NULL,
    "text" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "providerMessageId" TEXT,
    "intent" TEXT,
    "handledById" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inbound_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_scores" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "supportNeed" "SupportNeedLevel" NOT NULL,
    "supportReasons" TEXT[],
    "loyaltyScore" INTEGER NOT NULL,
    "segment" "LoyaltySegment" NOT NULL,
    "parts" JSONB NOT NULL,
    "lowConfidence" BOOLEAN NOT NULL DEFAULT false,
    "explanation" TEXT NOT NULL,
    "nextStep" TEXT NOT NULL,
    "aiDrafted" BOOLEAN NOT NULL DEFAULT false,
    "computedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farmer_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_estimates" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "cropName" TEXT NOT NULL,
    "season" "Season" NOT NULL,
    "areaAcres" DECIMAL(10,2) NOT NULL,
    "areaSource" TEXT NOT NULL DEFAULT 'DECLARED',
    "yieldSource" TEXT NOT NULL DEFAULT 'DISTRICT_AVG',
    "lowQuintal" DECIMAL(12,2) NOT NULL,
    "highQuintal" DECIMAL(12,2) NOT NULL,
    "sanityFlags" TEXT[],
    "computedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "district_yields" (
    "id" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "district" TEXT NOT NULL,
    "cropName" TEXT NOT NULL,
    "season" "Season" NOT NULL,
    "avgYieldQtlPerAcre" DECIMAL(8,2) NOT NULL,
    "year" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "district_yields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "labs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT,
    "nablCertNo" TEXT NOT NULL,
    "scopeSummary" TEXT,
    "validUntil" DATE NOT NULL,
    "verifiedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "labs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_limits" (
    "id" TEXT NOT NULL,
    "productSlug" TEXT NOT NULL,
    "parameter" TEXT NOT NULL,
    "maxLimit" DECIMAL(14,4) NOT NULL,
    "unit" TEXT NOT NULL,
    "severity" "QualitySeverity" NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'FSSAI',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quality_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_documents" (
    "id" TEXT NOT NULL,
    "fpoId" TEXT NOT NULL,
    "lotCode" TEXT,
    "batchCode" TEXT,
    "productSlug" TEXT NOT NULL,
    "labId" TEXT,
    "reportNumber" TEXT NOT NULL,
    "sampleReceivedOn" DATE NOT NULL,
    "reportIssuedOn" DATE NOT NULL,
    "customerNameOnReport" TEXT NOT NULL,
    "sampleDescription" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "extractedJson" JSONB NOT NULL,
    "aiConfidence" DECIMAL(4,3) NOT NULL DEFAULT 0.95,
    "aiDrafted" BOOLEAN NOT NULL DEFAULT true,
    "reviewStatus" "DocumentReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "integrityConcerns" TEXT[],
    "adminNote" TEXT,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_results" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "parameter" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "value" DECIMAL(14,4) NOT NULL,
    "unit" TEXT NOT NULL,
    "normalisedValue" DECIMAL(14,4),
    "limitValue" DECIMAL(14,4),
    "limitUnit" TEXT,
    "passed" BOOLEAN NOT NULL DEFAULT true,
    "severity" "QualitySeverity",
    "confidence" DECIMAL(4,3) NOT NULL DEFAULT 0.95,

    CONSTRAINT "lab_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fpo_quality_scores" (
    "id" TEXT NOT NULL,
    "fpoId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "band" "FpoQualityBand" NOT NULL,
    "parts" JSONB NOT NULL,
    "note" TEXT,
    "confirmedById" TEXT,
    "computedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fpo_quality_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "area_indicators" (
    "id" TEXT NOT NULL,
    "areaType" TEXT NOT NULL,
    "areaCode" TEXT NOT NULL,
    "areaName" TEXT NOT NULL,
    "district" TEXT,
    "stateCode" CHAR(2),
    "indicator" TEXT NOT NULL,
    "value" DECIMAL(16,4) NOT NULL,
    "unit" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "area_indicators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expansion_scenarios" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" "WhereNextMode" NOT NULL,
    "weights" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expansion_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_calls" (
    "id" TEXT NOT NULL,
    "task" "AiTaskType" NOT NULL,
    "promptVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costInr" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "outcome" TEXT NOT NULL DEFAULT 'SUCCESS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_calls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "loyaltyWeights" JSONB NOT NULL,
    "qualityPenalties" JSONB NOT NULL,
    "expansionWeights" JSONB NOT NULL,
    "localUnits" JSONB NOT NULL,
    "whatsappCostPerMsgInr" DECIMAL(8,4) NOT NULL DEFAULT 0.78,
    "smsCostPerMsgInr" DECIMAL(8,4) NOT NULL DEFAULT 0.22,
    "autoApprovePriceAlert" BOOLEAN NOT NULL DEFAULT false,
    "dailyAiSpendCapInr" DECIMAL(10,2) NOT NULL DEFAULT 500,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dashboard_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "delivery_zones_pincode_key" ON "delivery_zones"("pincode");

-- CreateIndex
CREATE INDEX "delivery_zones_status_isActive_idx" ON "delivery_zones"("status", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "leads_code_key" ON "leads"("code");

-- CreateIndex
CREATE INDEX "leads_mobile_createdAt_idx" ON "leads"("mobile", "createdAt");

-- CreateIndex
CREATE INDEX "leads_status_createdAt_idx" ON "leads"("status", "createdAt");

-- CreateIndex
CREATE INDEX "leads_pincode_idx" ON "leads"("pincode");

-- CreateIndex
CREATE UNIQUE INDEX "lab_reports_batchCode_key" ON "lab_reports"("batchCode");

-- CreateIndex
CREATE INDEX "lab_reports_productSlug_status_idx" ON "lab_reports"("productSlug", "status");

-- CreateIndex
CREATE INDEX "lab_reports_millingDate_idx" ON "lab_reports"("millingDate");

-- CreateIndex
CREATE INDEX "reviews_status_productSlug_createdAt_idx" ON "reviews"("status", "productSlug", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "farmer_stories_slug_key" ON "farmer_stories"("slug");

-- CreateIndex
CREATE INDEX "farmer_stories_isPublished_consentSigned_sortOrder_idx" ON "farmer_stories"("isPublished", "consentSigned", "sortOrder");

-- CreateIndex
CREATE INDEX "farmer_stories_district_idx" ON "farmer_stories"("district");

-- CreateIndex
CREATE INDEX "idempotency_records_expiresAt_idx" ON "idempotency_records"("expiresAt");

-- CreateIndex
CREATE INDEX "consent_history_farmerId_createdAt_idx" ON "consent_history"("farmerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "data_subject_requests_code_key" ON "data_subject_requests"("code");

-- CreateIndex
CREATE INDEX "data_subject_requests_status_dueAt_idx" ON "data_subject_requests"("status", "dueAt");

-- CreateIndex
CREATE INDEX "import_logs_entity_createdAt_idx" ON "import_logs"("entity", "createdAt");

-- CreateIndex
CREATE INDEX "stock_balances_storeId_idx" ON "stock_balances"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_resourceTypeId_storeId_key" ON "stock_balances"("resourceTypeId", "storeId");

-- CreateIndex
CREATE UNIQUE INDEX "batches_batchCode_key" ON "batches"("batchCode");

-- CreateIndex
CREATE INDEX "batches_resourceTypeId_createdAt_idx" ON "batches"("resourceTypeId", "createdAt");

-- CreateIndex
CREATE INDEX "batches_parentBatchId_idx" ON "batches"("parentBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "procurement_lots_code_key" ON "procurement_lots"("code");

-- CreateIndex
CREATE INDEX "procurement_lots_farmerId_createdAt_idx" ON "procurement_lots"("farmerId", "createdAt");

-- CreateIndex
CREATE INDEX "procurement_lots_fpoId_createdAt_idx" ON "procurement_lots"("fpoId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "regions_lgdCode_key" ON "regions"("lgdCode");

-- CreateIndex
CREATE INDEX "regions_stateCode_level_idx" ON "regions"("stateCode", "level");

-- CreateIndex
CREATE INDEX "regions_parentId_idx" ON "regions"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "mandis_name_district_stateCode_key" ON "mandis"("name", "district", "stateCode");

-- CreateIndex
CREATE INDEX "farmer_mandis_farmerId_rank_idx" ON "farmer_mandis"("farmerId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "farmer_mandis_farmerId_mandiId_key" ON "farmer_mandis"("farmerId", "mandiId");

-- CreateIndex
CREATE INDEX "collection_points_stateCode_district_idx" ON "collection_points"("stateCode", "district");

-- CreateIndex
CREATE UNIQUE INDEX "officer_territories_userId_stateCode_district_block_key" ON "officer_territories"("userId", "stateCode", "district", "block");

-- CreateIndex
CREATE INDEX "farmer_locations_farmerId_type_idx" ON "farmer_locations"("farmerId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "location_requests_tokenHash_key" ON "location_requests"("tokenHash");

-- CreateIndex
CREATE INDEX "location_requests_farmerId_createdAt_idx" ON "location_requests"("farmerId", "createdAt");

-- CreateIndex
CREATE INDEX "farm_parcels_farmerId_idx" ON "farm_parcels"("farmerId");

-- CreateIndex
CREATE INDEX "farm_parcel_history_parcelId_changedAt_idx" ON "farm_parcel_history"("parcelId", "changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "communication_preferences_farmerId_key" ON "communication_preferences"("farmerId");

-- CreateIndex
CREATE UNIQUE INDEX "message_templates_name_key" ON "message_templates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "broadcasts_code_key" ON "broadcasts"("code");

-- CreateIndex
CREATE INDEX "broadcasts_status_createdAt_idx" ON "broadcasts"("status", "createdAt");

-- CreateIndex
CREATE INDEX "broadcast_recipients_broadcastId_regionKey_idx" ON "broadcast_recipients"("broadcastId", "regionKey");

-- CreateIndex
CREATE UNIQUE INDEX "broadcast_recipients_broadcastId_farmerId_key" ON "broadcast_recipients"("broadcastId", "farmerId");

-- CreateIndex
CREATE INDEX "inbound_messages_fromPhone_receivedAt_idx" ON "inbound_messages"("fromPhone", "receivedAt");

-- CreateIndex
CREATE INDEX "farmer_scores_farmerId_computedOn_idx" ON "farmer_scores"("farmerId", "computedOn");

-- CreateIndex
CREATE INDEX "production_estimates_farmerId_cropName_idx" ON "production_estimates"("farmerId", "cropName");

-- CreateIndex
CREATE UNIQUE INDEX "district_yields_stateCode_district_cropName_season_year_key" ON "district_yields"("stateCode", "district", "cropName", "season", "year");

-- CreateIndex
CREATE UNIQUE INDEX "labs_nablCertNo_key" ON "labs"("nablCertNo");

-- CreateIndex
CREATE UNIQUE INDEX "quality_limits_productSlug_parameter_key" ON "quality_limits"("productSlug", "parameter");

-- CreateIndex
CREATE INDEX "lab_documents_fpoId_createdAt_idx" ON "lab_documents"("fpoId", "createdAt");

-- CreateIndex
CREATE INDEX "lab_documents_fileHash_idx" ON "lab_documents"("fileHash");

-- CreateIndex
CREATE INDEX "lab_documents_reportNumber_idx" ON "lab_documents"("reportNumber");

-- CreateIndex
CREATE INDEX "lab_results_documentId_idx" ON "lab_results"("documentId");

-- CreateIndex
CREATE INDEX "fpo_quality_scores_fpoId_computedOn_idx" ON "fpo_quality_scores"("fpoId", "computedOn");

-- CreateIndex
CREATE INDEX "area_indicators_areaType_stateCode_idx" ON "area_indicators"("areaType", "stateCode");

-- CreateIndex
CREATE UNIQUE INDEX "area_indicators_areaType_areaCode_indicator_key" ON "area_indicators"("areaType", "areaCode", "indicator");

-- CreateIndex
CREATE INDEX "ai_calls_createdAt_task_idx" ON "ai_calls"("createdAt", "task");

-- CreateIndex
CREATE INDEX "farmers_phone_idx" ON "farmers"("phone");

-- CreateIndex
CREATE INDEX "farmers_phone_firstName_idx" ON "farmers"("phone", "firstName");

-- CreateIndex
CREATE INDEX "farmers_loyaltySegment_idx" ON "farmers"("loyaltySegment");

-- CreateIndex
CREATE INDEX "fpos_qualityBand_idx" ON "fpos"("qualityBand");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_history" ADD CONSTRAINT "consent_history_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_history" ADD CONSTRAINT "consent_history_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_importedById_fkey" FOREIGN KEY ("importedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_parentBatchId_fkey" FOREIGN KEY ("parentBatchId") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_lots" ADD CONSTRAINT "procurement_lots_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regions" ADD CONSTRAINT "regions_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_mandis" ADD CONSTRAINT "farmer_mandis_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_mandis" ADD CONSTRAINT "farmer_mandis_mandiId_fkey" FOREIGN KEY ("mandiId") REFERENCES "mandis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_points" ADD CONSTRAINT "collection_points_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "officer_territories" ADD CONSTRAINT "officer_territories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_locations" ADD CONSTRAINT "farmer_locations_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_requests" ADD CONSTRAINT "location_requests_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_parcels" ADD CONSTRAINT "farm_parcels_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_parcels" ADD CONSTRAINT "farm_parcels_capturedById_fkey" FOREIGN KEY ("capturedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_parcel_history" ADD CONSTRAINT "farm_parcel_history_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "farm_parcels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_parcel_history" ADD CONSTRAINT "farm_parcel_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_preferences" ADD CONSTRAINT "communication_preferences_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "message_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_secondApprovedById_fkey" FOREIGN KEY ("secondApprovedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcast_recipients" ADD CONSTRAINT "broadcast_recipients_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "broadcasts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "broadcast_recipients" ADD CONSTRAINT "broadcast_recipients_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_messages" ADD CONSTRAINT "inbound_messages_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_messages" ADD CONSTRAINT "inbound_messages_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_scores" ADD CONSTRAINT "farmer_scores_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_estimates" ADD CONSTRAINT "production_estimates_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labs" ADD CONSTRAINT "labs_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_documents" ADD CONSTRAINT "lab_documents_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_documents" ADD CONSTRAINT "lab_documents_labId_fkey" FOREIGN KEY ("labId") REFERENCES "labs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_documents" ADD CONSTRAINT "lab_documents_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "lab_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fpo_quality_scores" ADD CONSTRAINT "fpo_quality_scores_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fpo_quality_scores" ADD CONSTRAINT "fpo_quality_scores_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expansion_scenarios" ADD CONSTRAINT "expansion_scenarios_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

