# Agahani (अगहनी) monorepo

Sourcing dashboard, public website and API for **Agahani**: fresh-milled staples (everyday rice, Katarni rice, chana dal, tur dal, besan, sattu, makhana) bought from farmer groups in Bihar and Jharkhand and sold first in Jamshedpur's Kadma–Sonari corridor.

| App | Stack | Port | What it is |
|---|---|---|---|
| `apps/api` | NestJS 11, Prisma 6, Supabase Postgres, nestjs-zod | 4000 | REST API, auth, business rules, cron jobs |
| `apps/dashboard` | Next.js 16, React 19, Tailwind 4, TanStack Query, React Hook Form | 3001 | Internal dashboard for the sourcing team |
| `apps/web` | Next.js 16, Tailwind 4 | 3000 | Public site agahani.in, store list, partner enquiry form |
| `packages/shared` | Zod 4, TypeScript | — | **One source of truth**: Zod schemas, enums, rules and types used by all three apps |

The same Zod schema validates a farmer in the dashboard form (React Hook Form + `zodResolver`) and in the API (`createZodDto` + global `ZodValidationPipe`), so the browser and server can never disagree about what a valid farmer is.

## Dashboard tabs

| Tab | What it does |
|---|---|
| **Home** | KPI band; interactive India map shaded by farmers, FPOs, open requests or assistance, with Agahani stores (squares) and FPOs (circles), filled = live, hollow = pipeline; state drill-down; request trend; what farmers are asking for; stock alerts; activity feed |
| **Farmers** | Filterable list (state, status, landholding class, gender, GI) and a six-step **Add farmer** wizard: personal & contact → address & GPS → land & farming → crops & marketable surplus → assets, bank & schemes → FPO, GI & DPDP consent. Draft autosave (never stores Aadhaar, PAN or bank digits). Profile page with totals, crops, requests and assistance |
| **FPOs** | Registration wizard: identity (CIN, GSTIN, FSSAI, scheme) → office & catchment → leadership → members & capital → commodities, resource types & infrastructure → bank, GI & partnership stage (Prospect → In discussion → Sampling → MoU signed → Active). Detail page with linked farmers and quantity supplied |
| **Requests** | Issues and requirements raised by farmers or FPOs, with response targets by priority (urgent 24 h, high 72 h, medium 7 d, low 14 d), allowed status transitions only, assignment, comments, timeline, optional bilingual SMS to the farmer, and "Record assistance" straight from a request |
| **Assistance audit** | Everything delivered: in-kind (seed, fertiliser), economic (input credit, advances, price premiums, assured procurement) and services (training, soil tests, scheme help). Repayable credit with repayments (cash, UPI, bank, or adjusted against produce), second-person verification, daily overdue flagging, 12-month chart, CSV export for auditors |
| **Resource audit** | Products → resource types (raw / processed / packed). Stock position grouped by product: in stock, required, quantity to add, coverage, health. **Add product** and **Add resource type** buttons. Stock ledger with row-locked balances, weighted-average cost, batch codes and milling dates. Market price board by type ID: latest mandi modal ₹/qtl, change, our cost per quintal, 60-day sparkline, 90-day history, optional daily Agmarknet sync |
| **Stores** | Kadma, Sonari and future stores, milling units and warehouses; each appears on the home map |
| **Team** | Staff accounts and roles: super admin, admin, field officer, viewer (read-only) |

Sign-in is passwordless: a 6-digit code by **email (Nodemailer)** or **SMS (Twilio)**.

## Folder structure

```
agahani/
├── apps/
│   ├── api/                         NestJS API
│   │   ├── prisma/
│   │   │   ├── schema.prisma        18 models, 40 enums
│   │   │   └── seed.ts              admin + realistic demo network
│   │   └── src/
│   │       ├── main.ts              helmet, cookies, CORS, Swagger at /api/docs
│   │       ├── app.module.ts        global Zod pipe, JWT + roles guards, throttler, filters
│   │       ├── config/env.ts        Zod-validated environment
│   │       ├── prisma/              PrismaService
│   │       ├── common/              guards, decorators, filters, Decimal interceptor,
│   │       │                        AES-256-GCM crypto, human-readable code generator
│   │       └── modules/
│   │           ├── auth/            OTP (email + SMS), refresh-token rotation
│   │           ├── notifications/   MailService (Nodemailer), SmsService (Twilio Verify / Messaging)
│   │           ├── users/  farmers/  fpos/  requests/  assistance/
│   │           ├── resources/       products, types, stock ledger, prices, Agmarknet sync
│   │           ├── stores/  dashboard/  public/  activity/  health/
│   │           └── <module>/        each: *.module.ts, *.controller.ts, *.service.ts, *.dto.ts
│   ├── dashboard/                   Next.js dashboard
│   │   ├── public/geo/india-states.json
│   │   └── src/
│   │       ├── proxy.ts             route guard (Next 16 "proxy", formerly middleware)
│   │       ├── app/login/           email / mobile OTP sign-in
│   │       ├── app/(app)/           home, farmers, fpos, requests, assistance, resources, stores, team
│   │       ├── components/          ui/, forms/ (fields, pickers, wizard), layout/, map/, per-domain forms
│   │       └── lib/                 API client with silent refresh, queries, URL-synced filters
│   └── web/                         Public website
├── packages/shared/src/
│   ├── enums.ts                     every enum (mirrors Prisma)
│   ├── schemas/                     Zod: common, auth, farmer, fpo, request, assistance, resource, store, public
│   ├── constants/                   36 states/UTs, 724 districts, labels, business rules (SLA, transitions, stock health)
│   ├── types.ts                     API response shapes
│   └── utils/format.ts              ₹ Indian grouping, lakh/crore, quantities
├── docs/                            ARCHITECTURE.md, GO-LIVE-CHECKLIST.md
├── docker-compose.yml               optional local Postgres
└── turbo.json, pnpm-workspace.yaml
```

## Getting started

Requirements: Node 20.11+ (22 recommended), pnpm 10 (`corepack enable`), a Supabase project.

```bash
pnpm install

# 1. Configure
cp apps/api/.env.example apps/api/.env              # fill DATABASE_URL, DIRECT_URL, secrets
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp apps/web/.env.example apps/web/.env.local

#    Generate secrets:
#    openssl rand -base64 48   → JWT_ACCESS_SECRET
#    openssl rand -base64 24   → OTP_PEPPER
#    openssl rand -base64 32   → FIELD_ENCRYPTION_KEY   (back this up: losing it makes bank numbers unreadable)

# 2. Database
pnpm db:migrate          # creates tables in Supabase (uses DIRECT_URL)
pnpm db:seed             # creates SEED_ADMIN_EMAIL as super admin (+ demo data if SEED_DEMO_DATA=true)

# 3. Run everything
pnpm dev                 # api :4000, dashboard :3001, web :3000
```

Open http://localhost:3001 and sign in with `SEED_ADMIN_EMAIL`. Without SMTP configured, in development the code is printed in the API console.

### Supabase connection strings
In Supabase: **Project settings → Database → Connection string**.
- `DATABASE_URL`: the **transaction pooler** string (port 6543) with `?pgbouncer=true&connection_limit=1`, used by the running API.
- `DIRECT_URL`: the **session / direct** string (port 5432), used only by `prisma migrate`.

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Runs all apps (shared package rebuilds on change) |
| `pnpm dev:dashboard` | API + dashboard only |
| `pnpm build` / `pnpm typecheck` | Through Turborepo, in dependency order |
| `pnpm db:migrate` / `db:deploy` | Create a migration in dev / apply migrations in production |
| `pnpm db:seed` / `db:studio` | Seed / open Prisma Studio |

API docs (Swagger, generated from the Zod DTOs): http://localhost:4000/api/docs

## How the pieces talk

- The dashboard and website call the API through a same-origin proxy (`/backend/*` → `API_URL/api/v1/*`, see each `next.config.ts`). Auth cookies stay first-party and no CORS setup is needed for the dashboard.
- Access token: 15-minute JWT in an httpOnly cookie. Refresh token: 7 days, rotated on every use, stored only as a SHA-256 hash; reusing an old one revokes every session for that user.
- Prisma `Decimal` columns are returned as JSON numbers by a global interceptor.

See **docs/ARCHITECTURE.md** for the full design and **docs/GO-LIVE-CHECKLIST.md** before launch.

## Map data
State boundaries in `apps/dashboard/public/geo/india-states.json` are simplified from district boundaries derived from **DataMeet India** (CC BY 4.0), matching the extent of DataMeet's official-boundary India composite. Keep the attribution, and have the depiction checked against Survey of India boundaries before any public use.
