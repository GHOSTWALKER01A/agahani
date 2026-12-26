# Architecture

## Principles

1. **One schema across API, dashboard, and web.** Domain input DTOs and shared JSON shapes live in `packages/shared/src/schemas` as Zod v4 schemas. The API binds them via `createZodDto`, while dashboard and public web forms reuse them through `zodFormResolver`. Cross-field constraints (cultivable ≤ total land, crop area per season ≤ land, MoU dates on signed partners, modal price bounds, milling dates on milling output, consent checks) execute consistently on client and server.
2. **Enums mirror Prisma.** `packages/shared/src/enums.ts` and `apps/api/prisma/schema.prisma` keep identical string values.
3. **Business rules & geo tables live in `@agahani/shared`.** SLA targets, state transitions, stock movement directions, stock health thresholds, canonical products, and Bihar/Jharkhand district coordinates + Voronoi builders sit in `packages/shared/src/constants/` and `packages/shared/src/utils/`.
4. **Domain-organized codebase ("Letsgo" style).** Frontends keep routes thin under `src/app/**` and isolate domain components/hooks under `src/features/<domain>/`, shared UI/layout primitives under `src/shared/`, and API/auth/i18n/utils under `src/core/`. The API splits infrastructure (`core/`), external adapters (`integrations/`), and business modules + repositories (`modules/`).

## API architecture & request pipeline

```
helmet → cookie-parser → ThrottlerGuard → JwtAuthGuard (@Public() skips)
       → RolesGuard (@Roles) → ZodValidationPipe → Controller → Service → Repository / PrismaService
       → DecimalInterceptor → PrismaExceptionFilter / ZodExceptionFilter
```

Validation errors normalize to `{ statusCode: 400, message, errors: [{ path, message }] }`. Health probes (`GET /api/v1/health` and `GET /api/v1/health/ready`) are `@Public()` and check process responsiveness plus PostgreSQL connectivity.

### Module & repository split

- `src/core/`: `config/env.ts` (Zod-validated startup env), `database/` (`PrismaService`, `withJobLock`), `http/` (`DecimalInterceptor`, exception filters, pagination), `security/` (`JwtAuthGuard`, `RolesGuard`, `CryptoService` AES-256-GCM keyring, `auth-cookies.ts`), `utils/` (`code.service.ts`, `csv.ts`, `xlsx.ts` with formula-injection sanitization, `bank-fields.ts`).
- `src/integrations/`: external adapters (`agmarknet/`, `agora/` for voice call tokens, `anthropic/`, `google-routes/`, `messaging/` for Nodemailer + Twilio + Meta WhatsApp Cloud, `spreadsheets/` for Google Sheets + Microsoft Graph Excel + `.xlsx` snapshot builder).
- `src/modules/`: 18 NestJS feature modules with extracted repository classes (`dashboard.repository.ts`, `procurement.repository.ts`, `resources.repository.ts`, `geography.map.repository.ts`) isolating complex Prisma queries and transactional row-locking from HTTP/service coordination.

### Roles

| Role            | Read | Create / edit | Delete, verify, stores, resource types, team |
| --------------- | ---- | ------------- | -------------------------------------------- |
| `SUPER_ADMIN`   | ✓    | ✓             | ✓ (and can grant admin)                      |
| `ADMIN`         | ✓    | ✓             | ✓                                            |
| `FIELD_OFFICER` | ✓    | ✓             | —                                            |
| `VIEWER`        | ✓    | —             | —                                            |

## Authentication (passwordless OTP)

1. `GET /auth/options`: the channels this server can deliver codes by. The login page shows only those.
2. `POST /auth/otp/request { channel: 'EMAIL' | 'SMS', identifier }`: sends a 6-digit code by **Nodemailer** (`SMTP_*`) or **Twilio** (`TWILIO_*`). Cooldown and hourly cap are checked under a lock per identifier, so parallel requests can't pass them together. Delivery continues after the answer, with one retry if the provider or network failed.
3. `POST /auth/otp/verify`: at most `OTP_MAX_ATTEMPTS` tries (default 5) within `OTP_TTL_SECONDS` (default 600). Only the newest code counts, once. Sets the cookies `agh_at` (access JWT, 15 min) and `agh_rt` (refresh token).
4. `POST /auth/refresh`: swaps the refresh token for a new pair.
5. `POST /auth/logout`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `DELETE /auth/sessions` (all other devices): **Settings → Your devices** in the dashboard.

**No account discovery.** Steps 2 and 3 answer unknown identifiers exactly like staff ones: same limits, same messages, same attempts left. An unknown identifier gets a stored code that is never sent and never right. With Twilio Verify, a refusal takes at least 800 ms, because only real accounts reach Twilio.

**Twilio Verify** creates and checks SMS codes itself; without it the API sends its own code, stored only as an HMAC-SHA256 (`OTP_PEPPER`). Verify repeats the same code until it expires and allows five checks for it in total, so a resend by SMS keeps the attempts used and the expiry. If Twilio can't be reached during a check, the answer is a 503 and the attempt is not counted.

**Sessions** (`token.service.ts`). A sign-in on one device is a *family* of `sessions` rows, one per refresh token, stored as SHA-256.

- The access token contains only the user id (`sub`) and family (`sid`). `JwtAuthGuard` checks both in the database, cached for 10 seconds, so a sign-out, deactivation or role change does not wait for the token to expire.
- A refresh token works once. For 60 seconds, presenting it again returns the *same* replacement, which covers parallel tabs and answers lost on a weak connection. The replacement is derived from the old token and a random salt in the row; neither is enough alone.
- After those 60 seconds, a second use means that two parties hold the token. That family ends; the person's other devices stay signed in.
- A session ends after `REFRESH_TTL_DAYS` (7) without use, and always `SESSION_MAX_DAYS` (30) after the code was entered.
- Deactivating someone, or changing the email or phone they sign in with, ends their sessions.
- The dashboard signs a person out only when the API answers 401 to a refresh, not when it can't be reached.

## Data model (59 models, 67 enums)

Key domain clusters in `apps/api/prisma/schema.prisma`:

- **Access & audit:** `User`, `Session`, `OtpCode`, `Counter`, `ActivityLog`
- **Network & geo:** `Farmer`, `FarmerCrop`, `FarmParcel`, `Fpo`, `Store`, `MandiHub`, `DeliveryZone`, `AreaMarketIndicator`, `NetworkSettings`
- **Procurement & quality:** `ProcurementLot`, `QualityToleranceLimit`, `LabReport`, `BatchGenealogy`, `IdempotencyRecord`
- **Operations & assistance:** `FarmerRequest`, `RequestEvent`, `AssistanceRecord`, `AssistanceRepayment`, `DataSubjectRequest`, `ConsentHistory`
- **Resources & market pricing:** `Product`, `ResourceType`, `StockMovement`, `MarketPrice`
- **Public funnel & communications:** `Lead`, `LeadSyncStatus`, `Enquiry`, `CustomerReview`, `FarmerStory`, `InboundMessage`, `BroadcastCampaign`, `VoiceCall`

### Security & DPDP highlights

- **PII & bank protection:** Only the last 4 digits of Aadhaar are stored; bank account numbers use AES-256-GCM versioned ciphertexts (`v1:` / `v2:`) via `FIELD_ENCRYPTION_KEY` (+ optional `FIELD_ENCRYPTION_KEY_V2` during key rotation). Full reveal requires an explicit reason and writes an audit log entry.
- **Consent & erasure:** Farmer registration records written/verbal DPDP consent; `ConsentHistory`, consent withdrawal, and DPDP data-subject request workflows (`farmers-dpdp.helper.ts`) govern retention vs anonymisation.
- **Transactional stock & lot locks:** Stock movements lock target resource rows via `SELECT … FOR UPDATE` inside Prisma transactions, maintain weighted-average unit cost, reject negative balances, and enforce milling dates on milling output.

### Calls and messages to one person

The call and message icons on farmer and lead rows use `modules/contact`. The server decides how each channel works for that person: `SERVER` (Twilio or WhatsApp Cloud sends it), `DEVICE` (opens the staff member's own WhatsApp or SMS app) or `BLOCKED` (no consent, replied STOP, or no real mobile number). The business WhatsApp number is used only within 24 hours of the person's last message to it.

A call is an Agora voice channel between two browsers, not a phone call. `Dial from my phone` is there for people without internet.

1. `POST /contact/calls` creates the call, and the staff member's browser connects first.
2. Only then `POST /contact/calls/:id/invite` opens the link and sends it, so nobody gets a link to a call that could not be set up. It leads to `/call/<token>` on the public website, lasts 15 minutes, and only its SHA-256 hash is stored (`VoiceCall`).
3. Agora reports a reloaded page exactly like a hang-up. So the answer page tells the API when the person really hangs up (`POST /public/call/:token/end`), and otherwise the dashboard waits two minutes for them to come back.

Both sides run on `startVoiceSession` in `packages/shared`, which holds the timeouts, retries and reconnecting, and is tested with a pretend SDK.

### Replies from farmers and customers

Twilio posts SMS replies to `/backend/webhooks/sms` and Meta posts WhatsApp replies to `/backend/webhooks/whatsapp` (`integrations/messaging/inbound-replies.ts` reads both). `STOP`/`बंद` switches messages off for everyone on that phone, `START`/`चालू` switches them on again, `1` opens a sell request, and a pin sets the farm location. In production, replies without a valid signature are refused.

### Scheduled jobs

All times are `Asia/Kolkata`. `withJobLock` (`core/database/job-lock.ts`) makes sure that only one API process runs a job at a time. The lock is a row in `job_locks` with an expiry time, so it works through any connection pool and frees itself if the process dies.

- Every 5 min (`broadcast-scheduled-dispatch`): sends scheduled broadcasts, and finishes broadcasts that a restart cut off in the last 24 hours.
- `02:00` (`lead-sheet-reconcile`): copies unsynced leads to Google Sheets / Microsoft 365 workbooks.
- `02:00` (`dpdp-retention`): anonymises eligible farmers who withdrew consent, and removes old `IdempotencyRecord` keys.
- `03:00` (`insights-scores`): refreshes farmer scores.
- `03:30` (`auth-cleanup`): removes old sign-in codes and sessions.
- `06:00` (`assistance-overdue`): marks overdue repayable assistance.
- `19:00` (`agmarknet-sync`): syncs opted-in commodities when `DATA_GOV_API_KEY` is configured.

## Dashboard (`apps/dashboard`)

- `src/proxy.ts` enforces auth cookie presence for `(app)/*` routes before rendering.
- `src/core/api/client.ts` coordinates single-flight `401 -> /auth/refresh` retries (and a single sign-out redirect when the refresh fails), forwards each query's `AbortSignal`, and normalizes `ApiError` responses (status, field errors, `retryAfter`, `x-request-id`).

### Data layer (TanStack Query)

- **Keys:** `src/core/api/query-keys.ts` is the only place keys are built. One factory per domain; every key starts with its domain's `all`, and per-record keys nest under `detail(id)`, so invalidating a record also refreshes its panels. It has no imports, so nothing can create an import cycle through it.
- **Reads:** `src/features/<domain>/api/*.queries.ts` export `queryOptions` factories (`farmerQueries.detail(id)`, `resourceQueries.balances(storeId)`, …) that pair each key with its fetch. Screens call `useSuspenseQuery(factory(...))` for their primary data; `useQuery` is kept for conditional lookups (pickers, form prefill, sheet dropdowns), the map's features, the broadcast audience preview and the lead-sync status widget.
- **Writes:** `useApiMutation` (`src/core/api/queries.ts`) toasts the outcome, maps server field errors onto forms and invalidates a `writes.*` set from `src/core/api/invalidation.ts`. Each set lists everything a kind of write makes stale across domains (e.g. a request also refreshes farmer and FPO profiles and the overview). A unit test fails if any key in any set is not a prefix of a real factory key.
- **Session:** `sessionQueries.me()` (`src/core/api/session.ts`). `AppShell` gates every screen on it with `useSessionUser()`, so role checks never render against a missing user.
- **Client:** `getQueryClient()` (`src/core/api/query-client.ts`) creates one client per server request and one for the browser. Its `QueryCache` toasts once when a background refresh fails while cached data stays on screen; 4xx responses are not retried.

### Loading and errors

- `QueryBoundary` (`src/shared/components/feedback/query-boundary.tsx`) wraps every suspense section: `ClientOnly` (data is fetched from the browser through `/backend`, so the server renders the skeleton) → `QueryErrorResetBoundary` → `SectionErrorBoundary` (Next's `catchError`, cleared on navigation) → `Suspense` with a skeleton. Independent sections (overview summary vs. map, farmer profile vs. insights) have their own boundaries.
- `FailureFallback` renders `describeFailure(error)` (`src/core/api/describe-failure.ts`): 401 → redirecting to sign-in, 403 → no access, 404 → not found, 429 → wait N seconds, 5xx/network → retry with the request id. "Try again" resets the failed queries before re-rendering.
- Route files: `(app)/error.tsx` and `app/error.tsx` reset query errors before `retry()`; `app/global-error.tsx` covers the root layout; `app/not-found.tsx` and `(app)/not-found.tsx` cover unknown URLs and missing records.
- List filters live in the URL (`useUrlFilters`). A change runs in a transition with optimistic control values; query keys read the committed `applied` filters, so a suspending list keeps its rows (dimmed through `isPending`) instead of flashing the skeleton.

### React Compiler

- Enabled with `reactCompiler: true` (`next.config.ts`, `babel-plugin-react-compiler`). `eslint-plugin-react-hooks` v7 runs the compiler's diagnostics in `pnpm lint`; there are no `eslint-disable` comments for hooks rules.
- Patterns the compiler needs: read form errors through `useFormState` (not `form.formState` during render), watch values with `useWatch`, pass `useNow()` to `timeAgo`/`dueLabel` instead of reading `Date.now()` in render, adjust state during render or remount with `key` instead of copying props into state in effects. Opt a component out with a `'use no memo'` directive only with a tracking comment.
- All confirmations and prompts use accessible UI primitives (`ConfirmDialog`, `PromptDialog`, `Sheet`) instead of native browser blocking popups; form state binds to Zod via `zodFormResolver`.

## Public website (`apps/web`)

- `src/app/layout.tsx` reads the `agahani_lang` cookie on the server to render SSR HTML in English (`en-IN`) or Hindi (`hi-IN`) without language flicker.
- `src/core/api/public-api.ts` fetches live store, network, catalog, review, story, and NABL lab report endpoints with graceful offline fallbacks and Cloudflare Turnstile support on public lead submission when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` are configured.

## Design system

Colours draw from Mithila (Madhubani) pigments: `neel` (indigo `#1F2E5A`), `haldi` (turmeric `#E0A21B`), `sindoor` (vermilion `#C2321E`), `dhaan` (paddy green), and `paper` (`#FAF8F4`). Typography pairs `Rozha One` (Devanagari + Latin display) with `Mukta` for body and numerical UI (`tabular-nums`).
