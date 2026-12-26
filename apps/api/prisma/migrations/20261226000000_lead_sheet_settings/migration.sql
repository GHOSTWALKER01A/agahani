-- CreateTable
CREATE TABLE "lead_sheet_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "config" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_sheet_settings_pkey" PRIMARY KEY ("id")
);
