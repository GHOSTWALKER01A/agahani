# Agahani Operational Runbooks & Production Readiness

## 1. OTP / SMS / Email Provider Outage (Twilio / SMTP)
1. Check `GET /api/v1/health/ready` (`status`, `db`, latency) and `GET /api/v1/health`, along with API logs filtered by `x-request-id`.
2. Verify configured credentials in the API environment (`core/config/env.ts`):
   - **Email OTP (Nodemailer):** verify `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
   - **SMS OTP (Twilio):** `TWILIO_ACCOUNT_SID`, an API key (`TWILIO_API_KEY_SID` + `TWILIO_API_KEY_SECRET`) or `TWILIO_AUTH_TOKEN`, and either `TWILIO_VERIFY_SERVICE_SID` or `TWILIO_MESSAGING_SERVICE_SID` / `TWILIO_FROM_NUMBER`. The API refuses to start with an incomplete set.
   - Search the API log for `Sign-in code delivery` and `Checking a sign-in code failed`. Common Twilio codes:

     | Code | Meaning | What to do |
     | --- | --- | --- |
     | 20003 | Wrong or revoked credentials | Set a new API key and release |
     | 20404 | No open code, or a wrong service SID | If it affects everyone, check `TWILIO_VERIFY_SERVICE_SID` |
     | 60202, 60203 | Five checks or five sends for one code | The person waits until the code expires (10 minutes) |
     | 60410 | Fraud Guard blocked the number's prefix for 12 hours | Sign in by email meanwhile |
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
- Nightly scheduler cleans eligible expired withdrawn records and 24-hour `IdempotencyRecord` keys under the `dpdp-retention` job lock.

## 6. Cron Lock Contention / Multi-Instance Coordination
Scheduled crons use `withJobLock` in `core/database/job-lock.ts`. The jobs and their times are in [ARCHITECTURE.md](ARCHITECTURE.md#scheduled-jobs).

A lock is a row in `job_locks` that expires 5 minutes after its last renewal. A running job renews it every minute. If the API stops in the middle of a job, the next run can start at most 5 minutes later, without any action.

If a job seems to be skipped, look for its name in the API logs and check who holds the lock:

```sql
SELECT name, holder, "expiresAt", "expiresAt" > now() AS active FROM job_locks;
```

Do not delete a row that is `active`: the job would run twice at the same time.

## 7. Incident Response & Secret Compromise
1. For one lost device or account: **Settings → Your devices**, or deactivate the person under **Team**. For a leaked secret: rotate `JWT_ACCESS_SECRET` and revoke active refresh sessions in PostgreSQL (`UPDATE "sessions" SET "revokedAt" = NOW() WHERE "revokedAt" IS NULL;`).
2. Rotate exposed third-party credentials (`GOOGLE_SERVICE_ACCOUNT_JSON`, `MS365_CLIENT_SECRET`, `DATA_GOV_API_KEY`, the Twilio API key or `TWILIO_AUTH_TOKEN`, `TURNSTILE_SECRET_KEY`, `ANTHROPIC_API_KEY`).
3. Audit `ActivityLog` entries (`BANK_REVEALED`, `UPDATED`, `DELETED`) filtered by actor and `x-request-id`.
