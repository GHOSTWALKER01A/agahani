# Architecture

## Principles
1. **One schema, three apps.** Every input shape lives in `packages/shared/src/schemas` as Zod. The API turns them into DTOs (`class CreateFarmerDto extends createZodDto(CreateFarmerSchema)`), the dashboard feeds them to React Hook Form, the website reuses the enquiry schema. Cross-field rules (cultivable ≤ total land, crop area per season ≤ land, MoU date for signed partners, modal price between min and max, milling date required for milling output) run identically in both places.
2. **Enums mirror Prisma.** `packages/shared/src/enums.ts` and the Prisma enums use identical string values.
3. **Business rules are data.** Response targets, allowed request status transitions, assistance type → nature defaults, stock direction per movement type and stock health thresholds are in `constants/rules.ts`, read by both API and UI.
4. **Dates cross the wire as ISO strings.** Schemas accept `2026-11-24` or full ISO timestamps and transform to `Date`, which keeps every DTO representable in OpenAPI.

## API request pipeline
```
helmet → cookie-parser → ThrottlerGuard → JwtAuthGuard (cookie or Bearer, @Public() skips)
       → RolesGuard (@Roles) → ZodValidationPipe → controller → service (Prisma)
       → DecimalInterceptor → PrismaExceptionFilter / ZodExceptionFilter
```
Validation errors come back as `{ statusCode: 400, message, errors: [{ path, message }] }`; the dashboard maps `errors[].path` onto form fields and jumps the wizard to the step containing the first error.

### Roles
| Role | Read | Create / edit | Delete, verify, stores, resource types, team |
|---|---|---|---|
| SUPER_ADMIN | ✓ | ✓ | ✓ (and can grant admin) |
| ADMIN | ✓ | ✓ | ✓ |
| FIELD_OFFICER | ✓ | ✓ | — |
| VIEWER | ✓ | — | — |

## Authentication (passwordless OTP)
1. `POST /auth/otp/request { channel: EMAIL|SMS, identifier }`: the response is identical whether or not the account exists (no user enumeration). For an active staff account, a 6-digit code is generated with `crypto.randomInt`, stored as HMAC-SHA256(pepper, target:code), and sent by Nodemailer or Twilio. Limits: 60 s resend cooldown, 5 codes per hour per target, 5 requests per minute per IP.
2. `POST /auth/otp/verify`: constant-time comparison, 5 attempts per code, 10-minute expiry. On success: access JWT (15 min) + refresh token (7 days), both httpOnly, SameSite=Lax cookies.
3. `POST /auth/refresh`: rotates the refresh token; reuse of a rotated token revokes all of that user's sessions.
4. SMS in India: **Twilio Verify** is recommended (it handles DLT-registered OTP templates). With Programmable Messaging you need your own DLT-registered sender ID and template.

## Data model (18 models, 40 enums)
- **Access:** User, Session, OtpCode, Counter (human-readable codes like `AGH-FR-000123`, `REQ-2611-0007`).
- **Network:** Farmer (+ FarmerCrop), Fpo (↔ ResourceType many-to-many), Store.
- **Operations:** FarmerRequest (+ RequestEvent timeline), AssistanceRecord (+ AssistanceRepayment).
- **Resources:** Product → ResourceType → StockMovement ledger, MarketPrice (₹/quintal, unique per type + market + date + source).
- **Other:** ActivityLog (home feed), Enquiry (website form).

### Farmer profile highlights
- Landholding class (marginal < 1 ha … large ≥ 10 ha) is computed by the API from acres.
- **Aadhaar:** only the last 4 digits are stored. **Bank account:** AES-256-GCM with `FIELD_ENCRYPTION_KEY`; only the last 4 digits are returned; admins can reveal the full number and every reveal is logged.
- **Consent (DPDP Act 2023):** creation requires `consentGiven: true`; method and timestamp are stored.
- **GI:** `giAuthorisedUser` + registration number for Katarni rice / Mithila makhana traceability.
- Edits can blank optional fields via `clearFields`, because an empty input otherwise means "unchanged".

### Stock ledger
`POST /resources/movements` runs in a transaction that locks the resource type row (`SELECT … FOR UPDATE`), rejects movements that would take stock below zero, updates `currentStock` and the weighted-average cost on inward lots, and records `balanceAfter`. Milling output must carry a milling date, the date printed large on the pack front.

### Scheduled jobs (Asia/Kolkata)
- 06:00: mark repayable assistance past its due date as overdue.
- 19:00: Agmarknet price sync (only if `DATA_GOV_API_KEY` is set). Resource types opt in with their exact Agmarknet commodity name.

## Dashboard
- App Router; every data screen is a client component using TanStack Query. Filters live in the URL (`/farmers?stateCode=JH&status=ACTIVE`) so views can be shared.
- `src/lib/api.ts` retries once after a silent refresh when a request returns 401 (single in-flight refresh shared by concurrent requests).
- `src/proxy.ts` (Next 16 convention) redirects to `/login` when no session cookie is present.
- Map: d3-geo Mercator projection of the bundled GeoJSON, sqrt colour scale, wheel/drag zoom, "Sourcing belt" focus (BR, JH, CG, WB, OD), keyboard-selectable states.

## Design system
Colours come from Mithila (Madhubani) pigments: neel (indigo) for structure, haldi (turmeric) for emphasis and focus, sindoor (vermilion) for urgency, dhaan (paddy green) for success, kajal (lamp-black ink) for text. Type: Rozha One (Devanagari + Latin display, by Indian Type Foundry) for titles and the अगहनी wordmark; Mukta (Ek Type) for interface text. The one decorative element is the Mithila double-line border with kachni hatching and a fish, on the sidebar edge and the website bands.
