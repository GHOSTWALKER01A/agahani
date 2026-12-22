# Agahani Operational Runbooks & Production Readiness

## 1. OTP / SMS / Email Provider Outage (Twilio / SMTP)
1. Check `GET /api/v1/health/ready` (`status`, `db`, latency) and `GET /api/v1/health`, along with API logs filtered by `x-request-id`.
2. Verify configured credentials in the API environment (`core/config/env.ts`):
   - **Email OTP (Nodemailer):** verify `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
   - **SMS OTP (Twilio):** verify `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and either `TWILIO_VERIFY_SERVICE_SID` (recommended for Indian DLT templates) or `TWILIO_MESSAGING_SERVICE_SID` / `TWILIO_FROM_NUMBER`.
3. Emergency continuity: never set `OTP_FIXED_CODE` in production (`EnvSchema` rejects `OTP_FIXED_CODE` whenever `NODE_ENV=production`). Keep at least two active `SUPER_ADMIN` accounts across both Email and SMS channels so admins can sign in over the healthy channel and rotate/refresh sessions cleanly (refresh cookie `agh_rt` defaults to `REFRESH_TTL_DAYS=7`).

## 2. Field Encryption Keyring Rotation (`v1` -> `v2`)
Agahani encrypts `Farmer.bankAccountEnc` and `Fpo.bankAccountEnc` with AES-256-GCM versioned ciphertext (`v1:<iv>:<tag>:<cipher>` or `v2:<iv>:<tag>:<cipher>`).
1. Generate a new 32-byte base64 key: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
2. Deploy with `FIELD_ENCRYPTION_KEY` kept as `v1` (read fallback) and `FIELD_ENCRYPTION_KEY_V2` set to the new key. `CryptoService` encrypts new writes with `v2` while seamlessly decrypting `v1` rows.
3. Run a targeted transaction re-encrypting rows where `crypto.needsReencryption(enc)` is `true`.
4. After zero `v1:` ciphertexts remain in `Farmer` and `Fpo`, promote the new key to `FIELD_ENCRYPTION_KEY` and retire `v1`.

## 3. Database Migration, Partial Unique Indexes & Supabase RLS
1. Run `pnpm db:migrate` (or `pnpm db:deploy` in CI/production) using `DIRECT_URL`, then run `pnpm --filter @agahani/api exec prisma migrate status` to detect drift.
2. Apply partial unique indexes for soft-deleted rows and enable Supabase Row-Level Security policies where PostgREST anon/authenticated access exists:

```sql
-- Partial unique indexes ensuring soft-deleted rows do not block re-registration
CREATE UNIQUE INDEX IF NOT EXISTS "farmers_phone_active_key"
  ON "farmers" ("phone") WHERE "deletedAt" IS NULL;

-- Defense-in-depth RLS (restrict direct PostgREST anon/authenticated access)
ALTER TABLE "farmers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fpos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "data_subject_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "procurement_lots" ENABLE ROW LEVEL SECURITY;
```

## 4. Batch Recall Procedure (`BatchGenealogy`)
1. Open **Dashboard → Resources → Batch trace** (or call `GET /api/v1/resources/batches/:batchCode/trace`).
2. Inspect upstream parent raw lots (`RAW_LOT`) and downstream milled/packed batches (`MILLED_LOT`, `PACKED_LOT`).
3. Review dispatches by store to quantify affected inventory and delivery dates.
4. Set the affected `LabReport.status` to `HELD_BACK` with `heldBackReason` and `heldBackAction` under **Leads & Web → Lab reports** so `/tests/[batch]` immediately displays the safety warning and replacement details.

## 5. DPDP Act 2023 Data Subject Requests & Erasure
- Staff log and track requests via `POST /api/v1/farmers/dsr` and `PATCH /api/v1/farmers/dsr/:dsrId`.
- Withdrawing consent (`POST /api/v1/farmers/:id/consent-withdraw`) appends to `ConsentHistory`, sets `withdrawnAt`, and blocks non-essential outreach while retaining statutory financial ledger history where active assistance/repayments exist.
- Hard anonymisation (`POST /api/v1/farmers/:id/erase`) scrubs farmer PII and encrypted bank numbers once statutory assistance locks clear.
- Nightly scheduler cleans eligible expired withdrawn records and 24-hour `IdempotencyRecord` keys under Postgres advisory lock coordination.

## 6. Cron Lock Contention / Multi-Instance Coordination
Scheduled crons use `withAdvisoryLock` (`pg_try_advisory_lock`) in `core/database/advisory-lock.ts`:
- `assistance-overdue` (`06:00` IST)
- `agmarknet-sync` (`19:00` IST)
- `broadcast-scheduled-dispatch` (`*/5` min)
- `lead-sheet-reconcile` (`02:00` IST) + daily DPDP retention (`2 AM`) & insights refresh (`3 AM`)

Because locks are session-scoped Postgres advisory locks, Postgres releases them automatically if a worker restarts. Inspect `/api/v1/health/ready` and API logs if a scheduled job skips unexpectedly.

## 7. Incident Response & Secret Compromise
1. Rotate `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` and revoke active refresh sessions in PostgreSQL (`UPDATE "sessions" SET "revokedAt" = NOW() WHERE "revokedAt" IS NULL;`).
2. Rotate exposed third-party credentials (`GOOGLE_SERVICE_ACCOUNT_JSON`, `MS365_CLIENT_SECRET`, `DATA_GOV_API_KEY`, `TWILIO_AUTH_TOKEN`, `TURNSTILE_SECRET_KEY`, `ANTHROPIC_API_KEY`).
3. Audit `ActivityLog` entries (`BANK_REVEALED`, `UPDATED`, `DELETED`) filtered by actor and `x-request-id`.
