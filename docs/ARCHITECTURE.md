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

- `src/core/`: `config/env.ts` (Zod-validated startup env), `database/` (`PrismaService`, `withAdvisoryLock`), `http/` (`DecimalInterceptor`, exception filters, pagination), `security/` (`JwtAuthGuard`, `RolesGuard`, `CryptoService` AES-256-GCM keyring, `auth-cookies.ts`), `utils/` (`code.service.ts`, `csv.ts`, `xlsx.ts` with formula-injection sanitization, `bank-fields.ts`).
- `src/integrations/`: external adapters (`agmarknet/`, `anthropic/`, `google-routes/`, `messaging/` for Nodemailer + Twilio + Meta WhatsApp Cloud, `spreadsheets/` for Google Sheets + Microsoft Graph Excel + `.xlsx` snapshot builder).
- `src/modules/`: 17 NestJS feature modules with extracted repository classes (`dashboard.repository.ts`, `procurement.repository.ts`, `resources.repository.ts`, `geography.map.repository.ts`) isolating complex Prisma queries and transactional row-locking from HTTP/service coordination.

### Roles

| Role            | Read | Create / edit | Delete, verify, stores, resource types, team |
| --------------- | ---- | ------------- | -------------------------------------------- |
| `SUPER_ADMIN`   | ✓    | ✓             | ✓ (and can grant admin)                      |
| `ADMIN`         | ✓    | ✓             | ✓                                            |
| `FIELD_OFFICER` | ✓    | ✓             | —                                            |
| `VIEWER`        | ✓    | —             | —                                            |

## Authentication (passwordless OTP)

1. `POST /auth/otp/request { channel: 'EMAIL' | 'SMS', identifier }`: response is identical regardless of account existence (prevents user enumeration). For active staff, a 6-digit OTP is generated with `crypto.randomInt`, hashed as HMAC-SHA256 using `OTP_PEPPER`, and dispatched via **Nodemailer** (`SMTP_*`) or **Twilio** (`TWILIO_VERIFY_SERVICE_SID` or Messaging Service).
2. `POST /auth/otp/verify`: constant-time comparison, retry budget (`OTP_MAX_ATTEMPTS`, default 5), TTL (`OTP_TTL_SECONDS`, default 600s). Sets httpOnly cookies `agh_at` (access JWT, default 15 min) and `agh_rt` (refresh token, default 7 days).
3. `POST /auth/refresh`: single-use refresh token rotation; replay revokes the user's sessions cleanly.

## Data model (56 models, 67 enums)

Key domain clusters in `apps/api/prisma/schema.prisma`:

- **Access & audit:** `User`, `Session`, `OtpCode`, `Counter`, `ActivityLog`
- **Network & geo:** `Farmer`, `FarmerCrop`, `FarmParcel`, `Fpo`, `Store`, `MandiHub`, `DeliveryZone`, `AreaMarketIndicator`, `NetworkSettings`
- **Procurement & quality:** `ProcurementLot`, `QualityToleranceLimit`, `LabReport`, `BatchGenealogy`, `IdempotencyRecord`
- **Operations & assistance:** `FarmerRequest`, `RequestEvent`, `AssistanceRecord`, `AssistanceRepayment`, `DataSubjectRequest`, `ConsentHistory`
- **Resources & market pricing:** `Product`, `ResourceType`, `StockMovement`, `MarketPrice`
- **Public funnel & communications:** `Lead`, `LeadSyncStatus`, `Enquiry`, `CustomerReview`, `FarmerStory`, `InboundMessage`, `BroadcastCampaign`

### Security & DPDP highlights

- **PII & bank protection:** Only the last 4 digits of Aadhaar are stored; bank account numbers use AES-256-GCM versioned ciphertexts (`v1:` / `v2:`) via `FIELD_ENCRYPTION_KEY` (+ optional `FIELD_ENCRYPTION_KEY_V2` during key rotation). Full reveal requires an explicit reason and writes an audit log entry.
- **Consent & erasure:** Farmer registration records written/verbal DPDP consent; `ConsentHistory`, consent withdrawal, and DPDP data-subject request workflows (`farmers-dpdp.helper.ts`) govern retention vs anonymisation.
- **Transactional stock & lot locks:** Stock movements lock target resource rows via `SELECT … FOR UPDATE` inside Prisma transactions, maintain weighted-average unit cost, reject negative balances, and enforce milling dates on milling output.

### Scheduled jobs (`Asia/Kolkata`, protected by `withAdvisoryLock`)

- `06:00` daily (`assistance-overdue`): marks overdue repayable assistance.
- `19:00` daily (`agmarknet-sync`): syncs opted-in commodities when `DATA_GOV_API_KEY` is configured.
- Every 5 min (`broadcast-scheduled-dispatch`): dispatches scheduled broadcasts.
- `02:00` UTC / daily (`lead-sheet-reconcile`, nightly DPDP retention, `03:00` insights scoring): reconciles unsynced leads to Google Sheets / Microsoft 365 workbooks, anonymises withdrawn eligible farmer records, and refreshes insights.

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
