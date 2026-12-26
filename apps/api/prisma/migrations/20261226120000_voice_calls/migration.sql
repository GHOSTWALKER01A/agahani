-- CreateTable
CREATE TABLE "voice_calls" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT,
    "leadId" TEXT,
    "startedById" TEXT,
    "inviteBy" "BroadcastChannel" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "answeredAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voice_calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "voice_calls_tokenHash_key" ON "voice_calls"("tokenHash");

-- CreateIndex
CREATE INDEX "voice_calls_farmerId_createdAt_idx" ON "voice_calls"("farmerId", "createdAt");

-- CreateIndex
CREATE INDEX "voice_calls_leadId_createdAt_idx" ON "voice_calls"("leadId", "createdAt");

-- AddForeignKey
ALTER TABLE "voice_calls" ADD CONSTRAINT "voice_calls_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_calls" ADD CONSTRAINT "voice_calls_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_calls" ADD CONSTRAINT "voice_calls_startedById_fkey" FOREIGN KEY ("startedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

