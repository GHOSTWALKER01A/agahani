# Agahani Operational Runbooks & Production Readiness

## 1. OTP / SMS Provider Outage (MSG91)
1. Check `GET /api/v1/health/ready` (`database`, `otp` status) and recent API logs by `x-request-id`.
2. Verify `OTP_CHANNEL` (`console` vs `msg91`) and MSG91 DLT template ID / credit balance.
3. Temporary manual contingency: never enable `OTP_FIXED_CODE` outside `NODE_ENV=test` (startup validator blocks it in production). Instead route critical field updates through a logged-in `ADMIN` session using existing refresh cookies (`agh_rt`, 30-day TTL).

## 2. Field Encryption Keyring Rotation (`v1` -> `v2`)
Agahani encrypts `Farmer.bankAccountEnc` and `Fpo.bankAccountEnc` with AES-256-GCM versioned ciphertext (`v1:<iv>:<tag>:<cipher>` or `v2:<iv>:<tag>:<cipher>`).
1. Generate a new 32-byte base64 key: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
2. Deploy with `FIELD_ENCRYPTION_KEY` kept as `v1` (read-only fallback) and `FIELD_ENCRYPTION_KEY_V2` set to the new key. `CryptoService` automatically encrypts all new writes with `v2` while decrypting `v1` records seamlessly.
3. Run a targeted rotation job for rows where `crypto.needsReencryption(enc)` is `true` inside a transaction updating `bankAccountEnc`.
4. After zero `v1:` ciphertexts remain, decommission `v1` cleanly.

## 3. Database Migration, Partial Unique Indexes & Supabase RLS
1. Run `pnpm db:migrate` against staging first, followed by `pnpm --filter @agahani/api exec prisma migrate status` to detect drift.
2. Apply partial unique indexes for soft-deleted rows & Supabase Row-Level Security policies (protecting Supabase REST exposure if PostgREST is enabled):

```sql
-- Partial unique indexes ensuring soft-deleted farmers/FPOs do not block re-registration
CREATE UNIQUE INDEX IF NOT EXISTS "Farmer_phone_active_key"
  ON "Farmer" ("phone") WHERE "deletedAt" IS NULL;

-- Defense-in-depth RLS (restrict direct PostgREST anon/authenticated access)
ALTER TABLE "Farmer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Fpo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DataSubjectRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProcurementLot" ENABLE ROW LEVEL SECURITY;
```

## 4. Batch Recall Procedure (`BatchGenealogy`)
1. Open **Dashboard → Resource audit → Batch genealogy** (or call `GET /api/v1/resources/batches/:batchCode/trace`).
2. Inspect **Upstream parent lots** (`RAW_LOT`) and **Downstream child batches** (`MILLED_LOT`, `PACKED_LOT`).
3. Review **Stores supplied** to obtain exact dispatched quantities per store and dates.
4. Flip the affected `LabReport.status` to `HELD_BACK` with `heldBackReason` and `heldBackAction` under **Leads & Web → NABL lab reports** so `agahani.in/tests/[batch]` immediately warns customers.

## 5. DPDP Act 2023 Data Subject Requests & Erasure
- Staff create/track requests via `POST /api/v1/farmers/dsr` & `PATCH /api/v1/farmers/dsr/:dsrId` (72-hour internal SLA).
- Withdrawing consent (`POST /api/v1/farmers/:id/consent-withdraw`) marks `ConsentHistory`, sets `withdrawnAt`, and blocks non-essential outreach while retaining 8-year statutory records where active repayments/assistance exist.
- Hard anonymisation (`POST /api/v1/farmers/:id/erase`) scrubs PII and bank ciphertexts unless active financial assistance obligations lock erasure.
- Nightly cron (`@Cron EVERY_DAY_AT_2AM`, advisory lock `dpdp:nightly_retention`) anonymises expired withdrawn records and purges 24h `IdempotencyRecord` keys.

## 6. Cron Lock Contention / Multi-Instance Coordination
All crons (`assistance:mark_overdue`, `market:agmarknet_sync`, `leads:sheets_sync`, `dpdp:nightly_retention`) use `withAdvisoryLock` (`pg_try_advisory_lock`). If a container terminates mid-run, Postgres releases the session lock automatically on connection close. Check `/api/v1/health/ready` if cron execution skips unexpectedly.

## 7. Incident Response & Secret Compromise
1. Rotate `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (invalidates all active cookies immediately) and update `RefreshToken` table (`UPDATE "RefreshToken" SET "revokedAt" = NOW()`).
2. Rotate `GOOGLE_SERVICE_ACCOUNT_JSON` / `AGMARKNET_API_KEY` if external sync creds were exposed.
3. Inspect `ActivityLog` (`BANK_REVEALED`, `UPDATED`, `DELETED`) filtered by actor & `x-request-id`.
