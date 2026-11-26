-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'FIELD_OFFICER', 'VIEWER');

-- CreateEnum
CREATE TYPE "OtpChannel" AS ENUM ('EMAIL', 'SMS');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "SocialCategory" AS ENUM ('GENERAL', 'OBC', 'SC', 'ST', 'EWS');

-- CreateEnum
CREATE TYPE "EducationLevel" AS ENUM ('NONE', 'PRIMARY', 'MIDDLE', 'SECONDARY', 'HIGHER_SECONDARY', 'GRADUATE', 'POST_GRADUATE');

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('HINDI', 'ENGLISH', 'MAITHILI', 'BHOJPURI', 'MAGAHI', 'ANGIKA', 'BAJJIKA', 'NAGPURI', 'KHORTHA', 'SANTHALI', 'KURUKH', 'HO', 'MUNDARI', 'BENGALI', 'ODIA', 'URDU', 'CHHATTISGARHI');

-- CreateEnum
CREATE TYPE "LandholdingClass" AS ENUM ('MARGINAL', 'SMALL', 'SEMI_MEDIUM', 'MEDIUM', 'LARGE');

-- CreateEnum
CREATE TYPE "LandOwnership" AS ENUM ('OWNED', 'LEASED_IN', 'SHARECROPPED', 'MIXED', 'TENANT_LANDLESS');

-- CreateEnum
CREATE TYPE "SoilType" AS ENUM ('ALLUVIAL', 'BLACK', 'RED', 'LATERITE', 'SANDY', 'CLAYEY', 'LOAMY', 'SANDY_LOAM', 'CLAY_LOAM');

-- CreateEnum
CREATE TYPE "IrrigationSource" AS ENUM ('CANAL', 'TUBEWELL', 'BOREWELL', 'OPEN_WELL', 'POND_TANK', 'RIVER_LIFT', 'CHECK_DAM', 'DRIP', 'SPRINKLER', 'RAINFED');

-- CreateEnum
CREATE TYPE "FarmingPractice" AS ENUM ('CONVENTIONAL', 'INTEGRATED', 'NATURAL', 'ORGANIC_IN_CONVERSION', 'ORGANIC_CERTIFIED');

-- CreateEnum
CREATE TYPE "Season" AS ENUM ('KHARIF', 'RABI', 'ZAID', 'PERENNIAL');

-- CreateEnum
CREATE TYPE "GovtScheme" AS ENUM ('PM_KISAN', 'PMFBY', 'KCC', 'SOIL_HEALTH_CARD', 'PM_KUSUM', 'PMKSY', 'E_NAM', 'PKVY', 'RKVY', 'STATE_INPUT_SUBSIDY');

-- CreateEnum
CREATE TYPE "IncomeBand" AS ENUM ('UPTO_50K', 'FROM_50K_TO_1L', 'FROM_1L_TO_2_5L', 'FROM_2_5L_TO_5L', 'ABOVE_5L');

-- CreateEnum
CREATE TYPE "FarmerStatus" AS ENUM ('PROSPECT', 'ONBOARDED', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "OnboardingSource" AS ENUM ('FIELD_VISIT', 'FPO_REFERRAL', 'FARMER_REFERRAL', 'CAMPAIGN', 'KVK_EVENT', 'WALK_IN', 'SELF_REGISTERED');

-- CreateEnum
CREATE TYPE "ConsentMethod" AS ENUM ('WRITTEN_FORM', 'VERBAL_RECORDED', 'OTP_VERIFIED');

-- CreateEnum
CREATE TYPE "FpoLegalForm" AS ENUM ('PRODUCER_COMPANY', 'COOPERATIVE_SOCIETY', 'SOCIETY', 'TRUST', 'OTHER');

-- CreateEnum
CREATE TYPE "FpoPromotionScheme" AS ENUM ('CSS_10K_FPO', 'NABARD', 'SFAC', 'NCDC', 'STATE_GOVT', 'NGO_CSR', 'SELF_PROMOTED');

-- CreateEnum
CREATE TYPE "PartnershipStatus" AS ENUM ('PROSPECT', 'IN_DISCUSSION', 'SAMPLING', 'MOU_SIGNED', 'ACTIVE', 'PAUSED', 'ENDED');

-- CreateEnum
CREATE TYPE "StoreType" AS ENUM ('FLAGSHIP', 'EXPERIENCE_CENTRE', 'FRANCHISE', 'SHOP_IN_SHOP', 'DARK_STORE', 'MILLING_UNIT', 'WAREHOUSE');

-- CreateEnum
CREATE TYPE "StoreStatus" AS ENUM ('PLANNED', 'UNDER_SETUP', 'OPERATIONAL', 'TEMPORARILY_CLOSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "RequestKind" AS ENUM ('ISSUE', 'REQUIREMENT');

-- CreateEnum
CREATE TYPE "RequestCategory" AS ENUM ('SEEDS', 'FERTILIZER', 'CROP_PROTECTION', 'EQUIPMENT', 'IRRIGATION', 'CREDIT', 'INSURANCE', 'SELL_PRODUCE', 'STORAGE', 'TRANSPORT', 'SOIL_TESTING', 'PEST_DISEASE', 'TRAINING', 'GOVT_SCHEME', 'PAYMENT', 'QUALITY_DISPUTE', 'OTHER');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'REJECTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "RequestChannel" AS ENUM ('FIELD_VISIT', 'PHONE_CALL', 'WHATSAPP', 'SMS', 'FPO_MEETING', 'WALK_IN', 'WEB');

-- CreateEnum
CREATE TYPE "RequestEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'ASSIGNED', 'COMMENT', 'ASSISTANCE_LINKED', 'UPDATED');

-- CreateEnum
CREATE TYPE "AssistanceNature" AS ENUM ('IN_KIND', 'ECONOMIC', 'SERVICE');

-- CreateEnum
CREATE TYPE "AssistanceType" AS ENUM ('SEED_SUPPLY', 'FERTILIZER_SUPPLY', 'CROP_PROTECTION_SUPPLY', 'EQUIPMENT_SUPPORT', 'INPUT_CREDIT', 'CASH_ADVANCE', 'PRICE_PREMIUM', 'ASSURED_PROCUREMENT', 'TRANSPORT_SUPPORT', 'STORAGE_SUPPORT', 'SOIL_TESTING', 'TRAINING', 'ADVISORY', 'SCHEME_FACILITATION', 'INSURANCE_FACILITATION', 'OTHER');

-- CreateEnum
CREATE TYPE "AssistanceStatus" AS ENUM ('PLANNED', 'APPROVED', 'DELIVERED', 'VERIFIED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RepaymentStatus" AS ENUM ('NOT_APPLICABLE', 'DUE', 'PARTIALLY_REPAID', 'REPAID', 'OVERDUE', 'WRITTEN_OFF');

-- CreateEnum
CREATE TYPE "PaymentMode" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'PRODUCE_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "Unit" AS ENUM ('KG', 'QUINTAL', 'TONNE', 'PACKET', 'BAG');

-- CreateEnum
CREATE TYPE "ResourceStage" AS ENUM ('RAW', 'PROCESSED', 'PACKED');

-- CreateEnum
CREATE TYPE "GiIndication" AS ENUM ('NONE', 'KATARNI_RICE', 'MITHILA_MAKHANA');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('INWARD_FARMER', 'INWARD_FPO', 'INWARD_OTHER', 'PROCESSING_OUTPUT', 'RETURN_IN', 'ADJUSTMENT_IN', 'PROCESSING_CONSUMED', 'SALE', 'SAMPLE', 'WASTAGE', 'ADJUSTMENT_OUT');

-- CreateEnum
CREATE TYPE "PriceSource" AS ENUM ('AGMARKNET', 'ENAM', 'MANDI_VISIT', 'FPO_QUOTE', 'TRADER_QUOTE', 'MANUAL');

-- CreateEnum
CREATE TYPE "EnquiryKind" AS ENUM ('FPO', 'FARMER', 'RETAIL_PARTNER', 'CUSTOMER', 'OTHER');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'CONTACTED', 'CONVERTED', 'CLOSED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "role" "Role" NOT NULL DEFAULT 'FIELD_OFFICER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_codes" (
    "id" TEXT NOT NULL,
    "channel" "OtpChannel" NOT NULL,
    "target" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ip" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counters" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "farmers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "fatherOrSpouseName" TEXT,
    "gender" "Gender" NOT NULL,
    "dateOfBirth" DATE,
    "phone" TEXT NOT NULL,
    "alternatePhone" TEXT,
    "whatsappAvailable" BOOLEAN NOT NULL DEFAULT false,
    "email" TEXT,
    "preferredLanguage" "Language" NOT NULL DEFAULT 'HINDI',
    "educationLevel" "EducationLevel",
    "householdSize" INTEGER,
    "socialCategory" "SocialCategory",
    "photoUrl" TEXT,
    "aadhaarLast4" CHAR(4),
    "pmKisanId" TEXT,
    "pan" TEXT,
    "kccHolder" BOOLEAN NOT NULL DEFAULT false,
    "kccLimitInr" DECIMAL(12,2),
    "bankAccountHolder" TEXT,
    "bankName" TEXT,
    "bankIfsc" TEXT,
    "bankAccountEnc" TEXT,
    "bankAccountLast4" CHAR(4),
    "upiId" TEXT,
    "village" TEXT NOT NULL,
    "gramPanchayat" TEXT,
    "block" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "pincode" CHAR(6),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "totalLandAcres" DECIMAL(10,2) NOT NULL,
    "cultivableLandAcres" DECIMAL(10,2),
    "irrigatedLandAcres" DECIMAL(10,2),
    "landholdingClass" "LandholdingClass" NOT NULL,
    "landOwnership" "LandOwnership" NOT NULL,
    "khasraNumbers" TEXT,
    "soilType" "SoilType",
    "soilHealthCardNo" TEXT,
    "irrigationSources" "IrrigationSource"[],
    "farmingPractice" "FarmingPractice" NOT NULL DEFAULT 'CONVENTIONAL',
    "organicCertificationBody" TEXT,
    "livestockCattle" INTEGER,
    "livestockBuffalo" INTEGER,
    "livestockGoatSheep" INTEGER,
    "livestockPoultry" INTEGER,
    "ownsTractor" BOOLEAN NOT NULL DEFAULT false,
    "ownsSmartphone" BOOLEAN NOT NULL DEFAULT false,
    "storageCapacityQuintal" DECIMAL(10,2),
    "annualFarmIncomeBand" "IncomeBand",
    "hasOutstandingLoan" BOOLEAN NOT NULL DEFAULT false,
    "schemes" "GovtScheme"[],
    "fpoId" TEXT,
    "fpoMembershipNo" TEXT,
    "fpoShares" INTEGER,
    "giAuthorisedUser" BOOLEAN NOT NULL DEFAULT false,
    "giRegistrationNo" TEXT,
    "status" "FarmerStatus" NOT NULL DEFAULT 'ONBOARDED',
    "onboardingSource" "OnboardingSource" NOT NULL DEFAULT 'FIELD_VISIT',
    "onboardedById" TEXT,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "consentMethod" "ConsentMethod" NOT NULL DEFAULT 'WRITTEN_FORM',
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tags" TEXT[],
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "farmers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_crops" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "resourceTypeId" TEXT,
    "cropName" TEXT NOT NULL,
    "variety" TEXT,
    "season" "Season" NOT NULL,
    "areaAcres" DECIMAL(10,2) NOT NULL,
    "expectedYieldQuintal" DECIMAL(12,2),
    "lastSeasonYieldQuintal" DECIMAL(12,2),
    "marketableSurplusQuintal" DECIMAL(12,2),
    "sowingMonth" INTEGER,
    "harvestMonth" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farmer_crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fpos" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "legalForm" "FpoLegalForm" NOT NULL,
    "registrationNumber" TEXT,
    "cin" TEXT,
    "registrationDate" DATE,
    "pan" TEXT,
    "gstin" TEXT,
    "fssaiLicenseNo" TEXT,
    "eNamRegistered" BOOLEAN NOT NULL DEFAULT false,
    "promotionScheme" "FpoPromotionScheme",
    "promotingInstitution" TEXT,
    "addressLine" TEXT,
    "villageOrTown" TEXT,
    "block" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "pincode" CHAR(6),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "villagesCovered" INTEGER,
    "operationalDistricts" TEXT[],
    "chairpersonName" TEXT NOT NULL,
    "chairpersonPhone" TEXT NOT NULL,
    "ceoName" TEXT,
    "ceoPhone" TEXT,
    "contactEmail" TEXT,
    "boardSize" INTEGER,
    "womenDirectors" INTEGER,
    "totalMembers" INTEGER NOT NULL,
    "womenMembers" INTEGER,
    "smallMarginalMembers" INTEGER,
    "authorisedCapitalInr" DECIMAL(14,2),
    "paidUpCapitalInr" DECIMAL(14,2),
    "lastFyTurnoverInr" DECIMAL(14,2),
    "primaryCommodities" TEXT[],
    "annualSupplyCapacityQuintal" DECIMAL(14,2),
    "hasWarehouse" BOOLEAN NOT NULL DEFAULT false,
    "warehouseCapacityMt" DECIMAL(12,2),
    "hasProcessingUnit" BOOLEAN NOT NULL DEFAULT false,
    "processingDetails" TEXT,
    "hasGradingSorting" BOOLEAN NOT NULL DEFAULT false,
    "hasColdStorage" BOOLEAN NOT NULL DEFAULT false,
    "hasCustomHiringCentre" BOOLEAN NOT NULL DEFAULT false,
    "hasTransport" BOOLEAN NOT NULL DEFAULT false,
    "bankName" TEXT,
    "bankIfsc" TEXT,
    "bankAccountEnc" TEXT,
    "bankAccountLast4" CHAR(4),
    "giAuthorisedUser" BOOLEAN NOT NULL DEFAULT false,
    "giRegistrationNo" TEXT,
    "partnershipStatus" "PartnershipStatus" NOT NULL DEFAULT 'PROSPECT',
    "mouSignedOn" DATE,
    "mouValidTill" DATE,
    "relationshipManagerId" TEXT,
    "qualityRating" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "fpos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stores" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "StoreType" NOT NULL,
    "status" "StoreStatus" NOT NULL DEFAULT 'PLANNED',
    "addressLine" TEXT NOT NULL,
    "locality" TEXT,
    "city" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "stateCode" CHAR(2) NOT NULL,
    "pincode" CHAR(6),
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "openedOn" DATE,
    "managerName" TEXT,
    "managerPhone" TEXT,
    "areaSqft" INTEGER,
    "monthlyCapacityKg" DECIMAL(12,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "hsnCode" TEXT,
    "gstRatePct" DECIMAL(5,2),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "variety" TEXT,
    "grade" TEXT,
    "stage" "ResourceStage" NOT NULL,
    "unit" "Unit" NOT NULL DEFAULT 'KG',
    "packSizeKg" DECIMAL(8,3),
    "currentStock" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "requiredQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reorderLevel" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "avgCostInr" DECIMAL(12,2),
    "standardCostInr" DECIMAL(12,2),
    "sellingPriceInr" DECIMAL(12,2),
    "shelfLifeDays" INTEGER,
    "giIndication" "GiIndication" NOT NULL DEFAULT 'NONE',
    "qualitySpec" TEXT,
    "agmarknetCommodity" TEXT,
    "agmarknetVariety" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL,
    "resourceTypeId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "signedQuantity" DECIMAL(14,3) NOT NULL,
    "balanceAfter" DECIMAL(14,3) NOT NULL,
    "unitCostInr" DECIMAL(12,2),
    "storeId" TEXT,
    "sourceFarmerId" TEXT,
    "sourceFpoId" TEXT,
    "batchCode" TEXT,
    "millingDate" DATE,
    "harvestSeason" "Season",
    "reference" TEXT,
    "notes" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_prices" (
    "id" TEXT NOT NULL,
    "resourceTypeId" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "district" TEXT,
    "stateCode" CHAR(2) NOT NULL,
    "minPriceInr" DECIMAL(12,2) NOT NULL,
    "maxPriceInr" DECIMAL(12,2) NOT NULL,
    "modalPriceInr" DECIMAL(12,2) NOT NULL,
    "priceDate" DATE NOT NULL,
    "source" "PriceSource" NOT NULL DEFAULT 'MANUAL',
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_requests" (
    "id" TEXT NOT NULL,
    "ticketNo" TEXT NOT NULL,
    "farmerId" TEXT,
    "fpoId" TEXT,
    "kind" "RequestKind" NOT NULL,
    "category" "RequestCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "channel" "RequestChannel" NOT NULL DEFAULT 'FIELD_VISIT',
    "resourceTypeId" TEXT,
    "quantity" DECIMAL(14,3),
    "unit" "Unit",
    "estimatedValueInr" DECIMAL(12,2),
    "neededBy" DATE,
    "attachments" TEXT[],
    "slaDueAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,
    "assignedToId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_events" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "type" "RequestEventType" NOT NULL,
    "fromStatus" "RequestStatus",
    "toStatus" "RequestStatus",
    "body" TEXT,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistance_records" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "farmerId" TEXT,
    "fpoId" TEXT,
    "requestId" TEXT,
    "nature" "AssistanceNature" NOT NULL,
    "type" "AssistanceType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "resourceTypeId" TEXT,
    "quantity" DECIMAL(14,3),
    "unit" "Unit",
    "amountInr" DECIMAL(14,2),
    "farmerBenefitInr" DECIMAL(14,2),
    "beneficiaryCount" INTEGER NOT NULL DEFAULT 1,
    "isRepayable" BOOLEAN NOT NULL DEFAULT false,
    "repaymentDueDate" DATE,
    "interestRatePct" DECIMAL(5,2),
    "amountRepaidInr" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "repaymentStatus" "RepaymentStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "status" "AssistanceStatus" NOT NULL DEFAULT 'DELIVERED',
    "deliveredOn" DATE,
    "season" "Season",
    "fundingSource" TEXT,
    "evidenceUrls" TEXT[],
    "notes" TEXT,
    "recordedById" TEXT,
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assistance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistance_repayments" (
    "id" TEXT NOT NULL,
    "assistanceId" TEXT NOT NULL,
    "amountInr" DECIMAL(14,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "mode" "PaymentMode" NOT NULL,
    "reference" TEXT,
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistance_repayments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiries" (
    "id" TEXT NOT NULL,
    "kind" "EnquiryKind" NOT NULL,
    "name" TEXT NOT NULL,
    "organisation" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "stateCode" CHAR(2),
    "district" TEXT,
    "message" TEXT NOT NULL,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_FpoResourceTypes" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_FpoResourceTypes_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "otp_codes_target_channel_createdAt_idx" ON "otp_codes"("target", "channel", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refreshTokenHash_key" ON "sessions"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "farmers_code_key" ON "farmers"("code");

-- CreateIndex
CREATE UNIQUE INDEX "farmers_phone_key" ON "farmers"("phone");

-- CreateIndex
CREATE INDEX "farmers_stateCode_district_idx" ON "farmers"("stateCode", "district");

-- CreateIndex
CREATE INDEX "farmers_fpoId_idx" ON "farmers"("fpoId");

-- CreateIndex
CREATE INDEX "farmers_status_idx" ON "farmers"("status");

-- CreateIndex
CREATE INDEX "farmers_deletedAt_idx" ON "farmers"("deletedAt");

-- CreateIndex
CREATE INDEX "farmer_crops_farmerId_idx" ON "farmer_crops"("farmerId");

-- CreateIndex
CREATE INDEX "farmer_crops_resourceTypeId_idx" ON "farmer_crops"("resourceTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "fpos_code_key" ON "fpos"("code");

-- CreateIndex
CREATE UNIQUE INDEX "fpos_cin_key" ON "fpos"("cin");

-- CreateIndex
CREATE INDEX "fpos_stateCode_district_idx" ON "fpos"("stateCode", "district");

-- CreateIndex
CREATE INDEX "fpos_partnershipStatus_idx" ON "fpos"("partnershipStatus");

-- CreateIndex
CREATE INDEX "fpos_deletedAt_idx" ON "fpos"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "stores_code_key" ON "stores"("code");

-- CreateIndex
CREATE INDEX "stores_stateCode_idx" ON "stores"("stateCode");

-- CreateIndex
CREATE INDEX "stores_status_idx" ON "stores"("status");

-- CreateIndex
CREATE UNIQUE INDEX "products_name_key" ON "products"("name");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "resource_types_code_key" ON "resource_types"("code");

-- CreateIndex
CREATE INDEX "resource_types_productId_idx" ON "resource_types"("productId");

-- CreateIndex
CREATE INDEX "stock_movements_resourceTypeId_occurredAt_idx" ON "stock_movements"("resourceTypeId", "occurredAt");

-- CreateIndex
CREATE INDEX "stock_movements_batchCode_idx" ON "stock_movements"("batchCode");

-- CreateIndex
CREATE INDEX "market_prices_resourceTypeId_priceDate_idx" ON "market_prices"("resourceTypeId", "priceDate");

-- CreateIndex
CREATE UNIQUE INDEX "market_prices_resourceTypeId_market_priceDate_source_key" ON "market_prices"("resourceTypeId", "market", "priceDate", "source");

-- CreateIndex
CREATE UNIQUE INDEX "farmer_requests_ticketNo_key" ON "farmer_requests"("ticketNo");

-- CreateIndex
CREATE INDEX "farmer_requests_status_priority_idx" ON "farmer_requests"("status", "priority");

-- CreateIndex
CREATE INDEX "farmer_requests_farmerId_idx" ON "farmer_requests"("farmerId");

-- CreateIndex
CREATE INDEX "farmer_requests_fpoId_idx" ON "farmer_requests"("fpoId");

-- CreateIndex
CREATE INDEX "farmer_requests_assignedToId_idx" ON "farmer_requests"("assignedToId");

-- CreateIndex
CREATE INDEX "farmer_requests_slaDueAt_idx" ON "farmer_requests"("slaDueAt");

-- CreateIndex
CREATE INDEX "request_events_requestId_createdAt_idx" ON "request_events"("requestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "assistance_records_code_key" ON "assistance_records"("code");

-- CreateIndex
CREATE INDEX "assistance_records_nature_type_idx" ON "assistance_records"("nature", "type");

-- CreateIndex
CREATE INDEX "assistance_records_farmerId_idx" ON "assistance_records"("farmerId");

-- CreateIndex
CREATE INDEX "assistance_records_fpoId_idx" ON "assistance_records"("fpoId");

-- CreateIndex
CREATE INDEX "assistance_records_deliveredOn_idx" ON "assistance_records"("deliveredOn");

-- CreateIndex
CREATE INDEX "assistance_records_repaymentStatus_idx" ON "assistance_records"("repaymentStatus");

-- CreateIndex
CREATE INDEX "assistance_repayments_assistanceId_idx" ON "assistance_repayments"("assistanceId");

-- CreateIndex
CREATE INDEX "activity_logs_createdAt_idx" ON "activity_logs"("createdAt");

-- CreateIndex
CREATE INDEX "activity_logs_entity_entityId_idx" ON "activity_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "enquiries_status_createdAt_idx" ON "enquiries"("status", "createdAt");

-- CreateIndex
CREATE INDEX "_FpoResourceTypes_B_index" ON "_FpoResourceTypes"("B");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_onboardedById_fkey" FOREIGN KEY ("onboardedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_crops" ADD CONSTRAINT "farmer_crops_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_crops" ADD CONSTRAINT "farmer_crops_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fpos" ADD CONSTRAINT "fpos_relationshipManagerId_fkey" FOREIGN KEY ("relationshipManagerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_types" ADD CONSTRAINT "resource_types_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_sourceFarmerId_fkey" FOREIGN KEY ("sourceFarmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_sourceFpoId_fkey" FOREIGN KEY ("sourceFpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_prices" ADD CONSTRAINT "market_prices_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_prices" ADD CONSTRAINT "market_prices_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_requests" ADD CONSTRAINT "farmer_requests_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_requests" ADD CONSTRAINT "farmer_requests_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_requests" ADD CONSTRAINT "farmer_requests_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_requests" ADD CONSTRAINT "farmer_requests_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_requests" ADD CONSTRAINT "farmer_requests_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "farmer_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "fpos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "farmer_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_resourceTypeId_fkey" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_records" ADD CONSTRAINT "assistance_records_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_repayments" ADD CONSTRAINT "assistance_repayments_assistanceId_fkey" FOREIGN KEY ("assistanceId") REFERENCES "assistance_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistance_repayments" ADD CONSTRAINT "assistance_repayments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FpoResourceTypes" ADD CONSTRAINT "_FpoResourceTypes_A_fkey" FOREIGN KEY ("A") REFERENCES "fpos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FpoResourceTypes" ADD CONSTRAINT "_FpoResourceTypes_B_fkey" FOREIGN KEY ("B") REFERENCES "resource_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
