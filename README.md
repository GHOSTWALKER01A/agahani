# Agahani (अगहनी) monorepo

Sourcing dashboard, public website and API for **Agahani**: fresh-milled staples (everyday rice, Katarni rice, chana dal, tur dal, besan, sattu, makhana) bought from farmer groups in Bihar and Jharkhand and sold first in Jamshedpur's Kadma–Sonari corridor.

| App | Stack | Port | What it is |
|---|---|---|---|
| `apps/api` | NestJS 11, Prisma 6, Supabase Postgres, nestjs-zod | 4000 | Modular REST API, OTP auth, DPDP controls, crons |
| `apps/dashboard` | Next.js 16, React 19, Tailwind 4, TanStack Query, React Hook Form | 3001 | Internal dashboard for the sourcing & ops team |
| `apps/web` | Next.js 16, React 19, Tailwind 4, React Hook Form | 3000 | Public site agahani.in, `/tests` NABL batch portal, farmer directory & lead funnel |
| `packages/shared` | Zod 4, TypeScript | — | **One source of truth**: Zod schemas, enums, geo data, rules and domain types |

The same Zod schema validates inputs in both React Hook Form (`@hookform/resolvers/zod`) on the Next.js frontends and `createZodDto` + `ZodValidationPipe` in the NestJS API, keeping validation identical across client and server.

## Dashboard routes

| Tab | What it does |
|---|---|
| **Home (`/`)** | KPI band, interactive India map (farmer/FPO/request/assistance shading + stores & FPO pins), state drill-down, request trends, resource coverage, stock alerts and activity feed |
| **Farmers (`/farmers`)** | Filterable registry, 6-step Add/Edit Farmer wizard with draft autosave, field parcel boundaries, DPDP consent withdrawal & data-subject requests, Aadhaar/bank masking with audited reveal, call (Agora) and SMS/WhatsApp icons on every row |
| **FPOs (`/fpos`)** | Partner FPO directory, 6-step onboarding & edit flow, catchment districts, commodity links, GI user status and partnership stages |
| **Requests (`/requests`)** | Issue/requirement queue with SLA countdowns, strict status transitions, assignments, bilingual SMS updates and one-click assistance creation |
| **Assistance (`/assistance`)** | In-kind, input credit, advances and services audit; second-person verification; repayments; automated overdue flagging and CSV export |
| **Procurement (`/procurement`)** | Lot weighing/grading arrival calculator, quality tolerance inspection, price overrides and payout tracking |
| **Resources (`/resources`)** | Product catalogue, raw/processed/packed stock ledger (`SELECT … FOR UPDATE`), transfers, batch genealogy trace, milling dates and mandi price history (manual + Agmarknet) |
| **Leads & Web (`/leads`)** | Household delivery leads with call and SMS/WhatsApp icons on every row, Google Sheets / Microsoft 365 / XLSX spreadsheet sync config, delivery zones, NABL lab reports and published household reviews / farmer stories |
| **Insights (`/insights`)** | Where-next expansion recommendations (area indicators import), loyalty scorecard and national crop price & cluster analytics |
| **Broadcasts (`/broadcasts`)** | Bilingual WhatsApp & SMS price advisory composer, preview and scheduled dispatch |
| **Stores (`/stores`)** | Kadma, Sonari and planned stores, mills and warehouses |
| **Workspace (`/workspace`)** | Unified workbook import/preview and regional data analytics |
| **Settings (`/settings`)** | Mandi hubs, partner labs, quality limits and risk-scoring threshold controls |
| **Team (`/team`)** | Staff directory and role management (`SUPER_ADMIN`, `ADMIN`, `FIELD_OFFICER`, `VIEWER`) |

Sign-in is passwordless: a 6-digit code by **email (Nodemailer)** or **SMS (Twilio Verify / Programmable Messaging)**.

## Folder structure ("Letsgo" feature-module layout)

```
agahani/
├── apps/
│   ├── api/                             NestJS API
│   │   ├── prisma/
│   │   │   ├── schema.prisma            57 models, 67 enums
│   │   │   └── seed.ts                  admin + demo sourcing network
│   │   ├── tests/                       security.test.ts, api-modules.test.ts, db/ (needs Postgres)
│   │   └── src/
│   │       ├── main.ts                  helmet, cookies, CORS, Swagger at /api/docs
│   │       ├── app.module.ts            global Zod pipe, JWT + roles guards, throttler, filters
│   │       ├── core/                    config (env), database (PrismaService, job locks),
│   │       │                            http (filters, interceptors, pagination), security, utils
│   │       ├── integrations/            agmarknet/, anthropic/, google-routes/, messaging/, spreadsheets/
│   │       └── modules/                 activity/, assistance/, auth/, broadcasts/, dashboard/, farmers/,
│   │                                    fpos/, geography/, health/, insights/, procurement/, public/,
│   │                                    quality/, requests/, resources/, stores/, users/
│   ├── dashboard/                       Next.js ops dashboard (`@agahani/dashboard`)
│   │   ├── tests/dashboard.test.ts      unit tests for core helpers, query keys & URL state
│   │   └── src/
│   │       ├── proxy.ts                 session gate (Next 16 proxy middleware)
│   │       ├── app/                     thin route shells (login + `(app)/*` tabs, error, loading)
│   │       ├── core/                    api/ (client, queries, keys), auth/, router/, styles/, utils/
│   │       ├── shared/                  components/ (ui/, forms/, layout/, map/ including GeoJSON map)
│   │       └── features/                assistance/, auth/, broadcasts/, farmers/, fpos/, import/,
│   │                                    insights/, leads/, network-map/, overview/, procurement/,
│   │                                    requests/, resources/, settings/, stores/, team/, workspace/
│   └── web/                             Public website agahani.in (`@agahani/web`)
│       ├── tests/web.test.ts            unit tests for pincode serviceability, catalog, slides & geo
│       └── src/
│           ├── proxy.ts                 request security / routing proxy
│           ├── app/                     thin routes (`/`, `/farmers`, `/tests`, `/tests/[batch]`, `/recipes/[slug]`, `/location/[token]`, `/privacy`)
│           ├── core/                    api/ (public-api, site-provider), config/ (site), i18n/, utils/
│           ├── shared/                  components/ (Modal, Icons, MithilaBand, SiteHeader, SiteFooter, FooterSubscribeBar)
│           └── features/                catalog/, farmers-directory/, gallery-stores/, hero/, lab-reports/,
│                                        leads/, location-share/, packaging/, reviews/, service-areas/
├── packages/shared/
│   ├── tests/shared.test.ts
│   └── src/
│       ├── enums.ts                     shared domain enums matching Prisma
│       ├── constants/                   indian-states, districts, bihar-jharkhand-geo, labels, products, rules, scoring
│       ├── schemas/                     Zod v4 DTOs & JSON blob schemas per domain
│       ├── types/                       domain-split TypeScript contracts
│       └── utils/                       format.ts, geo.ts
├── deploy/                              server/ (compose stack, release and backup scripts), first-boot script, rehearsal, secrets tool
├── infra/terraform/                     everything in AWS: network, server, backups, alarms, GitHub access
├── docs/                                CICD.md, AWS_ARCHITECTURE.md, DEPLOYMENT.md, ARCHITECTURE.md, RUNBOOKS.md, GO-LIVE-CHECKLIST.md
└── turbo.json, pnpm-workspace.yaml
```

## Getting started

Requirements: Node 20.11+ (22 recommended), pnpm 10 (`corepack enable`), Postgres / Supabase project.

```bash
pnpm install

# 1. Configure
cp apps/api/.env.example apps/api/.env
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp apps/web/.env.example apps/web/.env.local

#    Generate secrets:
#    openssl rand -base64 48   → JWT_ACCESS_SECRET
#    openssl rand -base64 24   → OTP_PEPPER
#    openssl rand -base64 32   → FIELD_ENCRYPTION_KEY

# 2. Database
pnpm db:migrate          # creates tables using DIRECT_URL
pnpm db:seed             # creates SEED_ADMIN_EMAIL super admin (+ demo data when seeded)

# 3. Run everything
pnpm dev                 # api :4000, dashboard :3001, web :3000
```

Open `http://localhost:3001` and sign in with `SEED_ADMIN_EMAIL`. Without SMTP/Twilio configured in development, codes are logged cleanly by the API.

### Supabase connection strings
In Supabase: **Project settings → Database → Connection string**:
- `DATABASE_URL`: the **transaction pooler** string (port 6543) with `?pgbouncer=true&connection_limit=1`, used by the running API.
- `DIRECT_URL`: the **session / direct** string (port 5432), used only by `prisma migrate`.

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Runs API, dashboard and public web together |
| `pnpm dev:dashboard` | Runs API + dashboard |
| `pnpm dev:web` | Runs API + public website |
| `pnpm typecheck` | Runs `tsc --noEmit` across all workspaces via Turborepo |
| `pnpm test` | Runs unit tests across `@agahani/shared`, `@agahani/api`, `@agahani/dashboard` and `@agahani/web` |
| `pnpm --filter @agahani/api test:db` | Tests scheduled jobs, sign-in and sessions against a real Postgres. `DATABASE_URL` must point to a database with "test" in its name |
| `pnpm build` | Builds all workspaces in dependency order via Turborepo |
| `pnpm format` / `pnpm format:check` | Formats / verifies Prettier style across all workspace source & test files |
| `pnpm db:migrate` / `db:deploy` | Creates migrations in dev / applies migrations in production |
| `pnpm db:seed` / `db:studio` | Seeds Postgres / opens Prisma Studio |

API docs (Swagger, when `SWAGGER_ENABLED=true`): `http://localhost:4000/api/docs`

## How the pieces talk

- Both Next.js apps proxy backend requests (on the server, Caddy sends most of them straight to the API) through `/backend/*` → `${API_URL}/api/v1/*` (`next.config.ts`). Auth cookies stay first-party (`agh_at` access cookie, `agh_rt` refresh cookie).
- Access token: 15-minute JWT (`JWT_ACCESS_TTL_SECONDS`). Refresh token: 7 days without use (`REFRESH_TTL_DAYS`), 30 days in total (`SESSION_MAX_DAYS`), replaced on every use; replaying an old one ends that session. Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#authentication-passwordless-otp).
- Prisma `Decimal` columns are serialized as JSON numbers by `DecimalInterceptor`.

See [docs/CICD.md](docs/CICD.md) (pipeline step by step), [docs/AWS_ARCHITECTURE.md](docs/AWS_ARCHITECTURE.md) (AWS design, backups and recovery), [infra/terraform/README.md](infra/terraform/README.md) (Terraform), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (server setup, releasing, rollback), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RUNBOOKS.md](docs/RUNBOOKS.md), and [docs/GO-LIVE-CHECKLIST.md](docs/GO-LIVE-CHECKLIST.md).

## Map data
State boundaries in `apps/dashboard/public/geo/india-states.json` are simplified from district boundaries derived from **DataMeet India** (CC BY 4.0). Keep attribution and verify boundaries against Survey of India guidance before public display.
