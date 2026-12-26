# CI/CD: how a change reaches production

This follows one change from a pull request to the live site: every CI check, the release rehearsal, the
manual approval, every step on the server, and the ways back.

- Setting it up and running it day to day: [DEPLOYMENT.md](DEPLOYMENT.md)
- The AWS side, Terraform, backups and disaster recovery: [AWS_ARCHITECTURE.md](AWS_ARCHITECTURE.md)

The source of truth is the code: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `deploy/` and
`infra/terraform/`. If this page and the code disagree, the code wins. Please fix the page.

> **Status, 26 December 2026.** Everything here is written and was tested on a developer machine, including a
> full release onto a test server against a simulated AWS. It has not run on GitHub or in a real AWS account yet.
> The changes of 26 December still need a full test run.

---

## 1. The whole picture

```mermaid
flowchart TD
    dev([Developer opens a pull request]) --> ci[CI: checks, build, images, migrations, infra]
    ci -- red --> fix([Fix and push again])
    ci -- green --> merge[Merge to main]
    merge --> ci2[CI runs again on main]
    merge --> gate[approval-gate: are reviewers and domains set?]
    ci2 --> images[Build 3 images once, push to ECR by commit SHA]
    images --> rehearse[Rehearse the release on a throwaway stack]
    rehearse --> wait{{"WAIT: a reviewer approves"}}
    gate --> wait
    wait -- rejected --> stop([Nothing is released])
    wait -- approved --> backup[Back up the database]
    backup --> migrate[Apply the migrations]
    migrate --> switch[Switch the containers]
    switch --> healthy{Healthy?}
    healthy -- yes --> live([Live, then checked from outside])
    healthy -- no --> back([Previous version starts again])
```

Four ideas carry the design:

1. **Build once, release the same images.** Each image is built one time and tagged with the full commit
   SHA. The rehearsal, production and a later rollback all use those same images. Nothing is built on the
   server.
2. **Rehearse before asking.** CI applies new migrations to a database with demo data. Then the real `deploy.sh`
   runs the real images against an empty database. Only after both is anyone asked to approve. Neither uses
   production data or secrets, so a migration that fails only on real rows, or a wrong secret, still shows up in
   production. The running version then stays live, or comes back.
3. **Production needs a person, and AWS checks that too.** The production job waits for a reviewer. AWS gives
   the production role only to a job that has passed that approval. If the approval rule is missing, the
   pipeline refuses to deploy.
4. **Back up, migrate, then switch.** Until the switch, the old version keeps serving. An unhealthy new
   version is replaced by the previous one automatically.

---

## 2. What starts a pipeline

| Event | What runs |
|---|---|
| Push to a branch without a pull request | Nothing |
| Pull request opened or updated | CI (section 3). A newer push cancels the older run |
| Merge or push to `main` | CI, images, rehearsal, approval, production (sections 4–6) |
| **Actions → Deploy → Run workflow**, no version | The same as a push to `main` |
| **Actions → Deploy → Run workflow**, with a commit SHA | Rollback: straight to approval, then production (section 7) |

A newer run never cancels a production deploy, so a release is not cut off halfway. Runs do not wait for each other
either: an emergency rollback can be approved while other runs are still waiting. If two are approved at the same
time, the server refuses the second one with "Another release is running". Run that job again afterwards.

---

## 3. CI step by step

`ci.yml` runs on every pull request, and `deploy.yml` calls the same file on `main`, so both run the same
checks. Pull requests need no secrets and never touch AWS, Supabase or the server.

```mermaid
flowchart LR
    pr([Pull request]) --> checks & build & images & migrations & infra
    subgraph parallel [All at the same time]
      checks["checks<br/>format, types, lint, tests"]
      build["build<br/>all apps and packages"]
      images["images<br/>the three Dockerfiles"]
      migrations["migrations<br/>Postgres 16"]
      infra["infra<br/>Terraform, server scripts"]
    end
    checks & build & images & migrations & infra --> ok([Ready to merge])
```

### Step 0: setup

`.github/actions/setup` installs pnpm and Node 22, runs `pnpm install --frozen-lockfile`, and generates the
Prisma client. The install fails if `pnpm-lock.yaml` does not match the `package.json` files.

### Step 1: `checks`

| Order | Command | Stops the merge when |
|---|---|---|
| 1 | `pnpm format:check` | A file is not formatted with Prettier. Fix: `pnpm format` |
| 2 | `pnpm typecheck` | Any TypeScript error in the API, dashboard, website or shared package |
| 3 | `pnpm lint` | Any ESLint warning in the dashboard, including code the React Compiler cannot compile |
| 4 | `pnpm test` | Any unit test fails in the four packages |

Only the dashboard has a `lint` script today. The API and website are covered by types and tests.

### Step 2: `build`

`pnpm build` builds the shared package, the API and both Next.js sites. This catches errors that types
miss, such as a page that fails while it is being generated.

On a pull request, `images` also builds the three Docker images without pushing them. On `main` it is skipped, because
the real images are built right after CI.

### Step 3: `migrations`

This job runs against a real PostgreSQL 16:

1. **Merged migrations are frozen.** Editing or deleting a `migration.sql` that is already on `main` fails
   the pull request. Production has already run it, so the edit would never arrive there.
2. **Every migration applies from zero** (`pnpm db:deploy`).
3. **The schema matches the migrations.** `prisma migrate diff` must find no difference from
   `schema.prisma`. This catches a changed schema with no migration.
4. **Scheduled jobs, broadcasts and sign-in work on a real database** (`test:db`): a job never runs twice at the
   same time, a lock is always released, a broadcast that was cut off is finished without sending twice, and
   parallel sign-ins, refreshes and sign-outs can't get around their limits. Lead sheet settings are kept too.
5. **New migrations work on a database with rows** (`deploy/ci/upgrade-with-data.sh`). It builds a second database as
   `main` has it, fills it with the demo data, then applies the new migrations. This catches, for example, a new
   required column without a default, which an empty database accepts. It cannot catch a problem in a table that the
   demo data leaves empty, so still read the SQL.

### Step 4: `infra`

1. `terraform fmt -check`, and `validate -no-tests` and `test` for `bootstrap`, `global` and `production`. The tests use a
   pretend AWS, so this job has no access to the real one.
2. A Trivy scan for insecure settings. Its image is pinned by digest, because version tags of Trivy were replaced
   with malware in March 2026.
3. `shellcheck` on every script in `deploy/`.

CI never runs `terraform plan` or `apply`. Both need access to the real account, so a person runs them
([infra/terraform/README.md](../infra/terraform/README.md)).

The GitHub actions and the images on the server are pinned to an exact version, so a moved tag cannot bring in other
code. Dependabot opens a pull request with updates once a month.

**Result:** make all these jobs required in the `main` branch protection, so a red pull request cannot be
merged ([DEPLOYMENT.md, step 3](DEPLOYMENT.md#3-set-up-github)).

---

## 4. The `main` pipeline: build, then rehearse

### Step 1: `approval-gate`

A GitHub environment without required reviewers deploys straight away and gives no warning. This job stops
the run unless all of these are true:

- the run is on `main`;
- the version is a full 40-character commit SHA;
- the `production` environment has at least one required reviewer, and not every branch may use it;
- the variables `WEB_DOMAIN` and `DASHBOARD_DOMAIN` are set, because the last check of a release needs them.

### Step 2: `ci`

All of section 3 runs again, on the merged commit.

### Step 3: `images`

Three images build in parallel and go to the private registry (ECR) in Mumbai:

| Image | Contains |
|---|---|
| `agahani-api:<sha>` | NestJS API, Prisma, all migrations, the first-admin seed, and the scripts from `deploy/server` |
| `agahani-dashboard:<sha>` | Staff dashboard |
| `agahani-web:<sha>` | Public website |

The job signs in to AWS with GitHub's identity token and gets the role `agahani-github-images` for one hour. That
role can push and pull these three images and nothing else, and only workflows on `main` can use it.

The registry refuses to overwrite a version. If you run the same commit again, its images are reused.

The website's `NEXT_PUBLIC_*` values come from repository variables and are fixed at build time. Changing
one needs a new commit on `main`.

### Step 4: `rehearsal`

`deploy/rehearse.sh` starts the full production stack on the GitHub runner, with a throwaway Postgres and
made-up settings, then:

1. runs the real `deploy.sh`: pull, backup, migrate, start, health checks;
2. opens the home page, `/farmers` and the dashboard sign-in page through Caddy;
3. creates the first admin with the real seed;
4. reads the row counts that the backups rely on.

It uses no production data and no production secrets.

---

## 5. The manual approval

The `production` job waits with the status **Waiting**. Nothing has touched the server yet.

**Who can approve:** the people listed as required reviewers on the `production` environment. One approval
is enough. Turn off "Allow administrators to bypass configured protection rules", or an admin can skip the
wait.

**How to release:**

1. Open **Actions → Deploy** and choose the newest run. CI, images and rehearsal must be green.
2. If the change has a migration, read its SQL in the pull request. Look for changes to large tables,
   dropped columns and data updates.
3. Pick a quiet moment. Avoid the times when background jobs run (section 6.3).
4. **Review deployments → production → Approve and deploy.**

**If nobody approves,** nothing is released, and GitHub fails the job after 30 days.

**Limits to know:**

- An approved run stops if `main` has moved on in the meantime, so an old version cannot replace a newer one.
  Approve the newest run and reject the older ones, or use **Run workflow** with a commit SHA to release an older version on purpose.
- With one maintainer, the author approves their own change. Once there are two, turn on "Prevent
  self-review".
- Required reviewers need a public repository on GitHub Free, Pro and Team. If the repository becomes
  private on those plans, `approval-gate` stops every release.

---

## 6. CD step by step: what happens on the server

### 6.1 Getting to the server

The server has no open port for this. After approval, the job:

1. stops if `main` has moved on, unless this is a rollback;
2. gets the role `agahani-github-production` for one hour;
3. finds the one running server with the tag `agahani-env=production`;
4. asks AWS Systems Manager to run the document `agahani-deploy` on it, with the commit SHA as the only input;
5. waits for the end and shows what the script printed.

On the server, the document signs in to the registry with the server's own role, copies the scripts out of the API
image of that version, and starts `release.sh`. A rollback therefore also gets the scripts of its own version.

`release.sh` does the rest:

1. writes `.env` and `api.env` from Parameter Store, and stops if a required setting is missing;
2. runs `deploy.sh` (next section);
3. records the live version in Parameter Store;
4. installs the backup timers and the monitoring settings of this version.

### 6.2 `deploy.sh` in order

```mermaid
sequenceDiagram
    participant GH as GitHub job
    participant S as Server
    participant R as Image registry
    participant DB as Supabase Postgres
    GH->>S: Systems Manager: agahani-deploy, SHA
    S->>S: settings from Parameter Store, take the lock
    S->>R: pull the api, dashboard and web images
    S->>DB: pg_dump, saved on the server (newest 7 kept, at most 35 days)
    S->>DB: prisma migrate deploy
    Note over S,DB: The old version is still serving
    S->>S: replace api, dashboard, web and wait until healthy
    S->>S: reload Caddy, call /backend/health/ready on both sites
    alt healthy
        S->>S: record the version, remove old images
        S-->>GH: "SHA is live"
        GH->>S: check both sites from the internet
    else not healthy
        S->>S: start the previous version with its settings
        S-->>GH: the job fails
    end
```

| Step | What it does | If it fails |
|---|---|---|
| 1. Lock | Never at the same time as another release or a database dump | Waits up to 10 minutes, then stops |
| 2. Pull | Downloads the three images | The running version is not touched |
| 3. Back up | `pg_dump` of the `public` schema to `/opt/agahani/backups` | The running version is not touched |
| 4. Migrate | `prisma migrate deploy` over the direct connection | The running version is not touched. The error is in `last-migration.log` on the server |
| 5. Start | Replaces the containers and waits up to 180 seconds for health checks | The previous version starts again, with the settings it had. What the failed containers logged is in `last-failed-release.log` on the server |
| 6. Check the route | Calls `/backend/health/ready` on both sites through Caddy. This passes through Next.js to the API and the database | The previous version starts again |
| 7. Record | Writes `.current-version`, keeps a copy of the settings, and keeps this version's images and the previous one's | – |
| 8. Outside check | GitHub calls both live domains with real HTTPS certificates | The job is red but the new version **stays live**: check DNS, certificates and the firewall |

**Expect a short pause.** There is one server, so containers are replaced in place. Caddy holds pages and data calls
for up to 30 seconds instead of failing at once. In a local test on a slow computer, no page request failed. 10 of 61
data calls did, because they still went through Next.js then. That has not been measured again since they go straight
to the API.

**The logs are public,** because the repository is. `deploy.sh` never prints container logs or database
errors, which can contain farmers' personal data. They stay on the server and in CloudWatch.

**If GitHub loses the connection or you cancel the job,** the release still finishes on the server. Its output is in
CloudWatch, in `/agahani/production/deploy`.

### 6.3 Background jobs and releases

The API runs its own scheduled jobs. Replacing the API container stops a job that is running, and a job that
is due during the pause is missed until its next time.

| Time (IST) | Job | If a release interrupts it |
|---|---|---|
| Every 5 min, 9:00–20:00 | Send scheduled broadcasts to farmers | Continues by itself, see below |
| 02:00 | Lead sheet reconcile | Runs again the next night |
| 02:00 | Consent retention clean-up | Runs again the next night |
| 03:00 | Farmer scores | Runs again the next night |
| 03:30 | Remove old sign-in codes and sessions | Runs again the next night |
| 06:00 | Mark overdue assistance | Runs again the next day |
| 19:00 | Mandi prices | Runs again the next day |

**Broadcasts.** Before it stops, the API finishes the message it is sending. Within ten minutes, the new container
continues with the farmers who are still waiting. If the server loses power in the middle of a message, that one
farmer may get it twice.

---

## 7. Rolling back

| Situation | What to do | Database |
|---|---|---|
| The new version never became healthy | Nothing. `deploy.sh` already started the previous one | Migrations stay |
| The new version is healthy but wrong | **Actions → Deploy → Run workflow**, enter the full SHA of an earlier release, then approve | Migrations stay |
| Data was damaged | Restore the affected rows ([runbook A](AWS_ARCHITECTURE.md#runbook-a-undo-a-mistake)) | Restored by hand |

A rollback reuses the images already built for that commit, so it skips CI, images and the rehearsal. It can
go back to any version that is still in the registry. That keeps the newest 50 builds, and every merge to `main` is
one, released or not.

Migrations are never reversed. The migration step of an older version accepts a newer database: Prisma
ignores migrations it does not know. The older code then works only if migrations add before they remove,
which is the next section.

---

## 8. Database changes through the pipeline

```mermaid
flowchart TD
    edit["Edit schema.prisma"] --> make["pnpm db:migrate<br/>creates migration.sql"]
    make --> pr["Pull request:<br/>SQL is reviewed"]
    pr --> ci["CI: applies from zero and<br/>on demo data, matches the schema"]
    ci --> reh["Rehearsal: applies<br/>in the real image"]
    reh --> bak["Production: backup"]
    bak --> dep["prisma migrate deploy"]
    dep --> new["New version starts"]
```

Rules:

1. **Commit the migration folder** in `apps/api/prisma/migrations` with the code that needs it. The API
   image carries every migration.
2. **Never edit a merged migration.** Add another one.
3. **Add first, remove later.** The old version serves while migrations run, and a rollback keeps them:
   1. release 1 adds the new column or table;
   2. release 2 moves the code and data to it;
   3. release 3 drops the old one, once nothing reads it.
4. **Never run `prisma db push` on production.** It changes tables without a migration, and the next deploy
   fails.

A failed migration blocks later deploys until it is resolved:
[DEPLOYMENT.md, If a migration fails](DEPLOYMENT.md#if-a-migration-fails).

---

## 9. Secrets and access

| Where | What is there | Who can read it |
|---|---|---|
| GitHub | The AWS account number, only so that the logs hide it. **No key and no password** | Workflows |
| GitHub repository variables | Domains, `NEXT_PUBLIC_*`: public values | Everyone |
| Parameter Store, `/agahani/production/api/*`, encrypted | Database, encryption key, SMTP, Twilio, Google, WhatsApp | AWS administrators and the server |
| `/opt/agahani/api.env` on the server | The same values, written at each release | Administrators |
| Password manager | A copy of `api.env`, including `FIELD_ENCRYPTION_KEY` | Owners. Without the key, stored bank numbers cannot be read |

**What GitHub may do in AWS:**

| Role | Who gets it | What it can do |
|---|---|---|
| `agahani-github-images` | Workflows on `main` | Push and pull the three images |
| `agahani-github-production` | Jobs in the `production` environment, so after approval | Start `agahani-deploy` with a commit SHA on the Agahani server, and read its result |

**If a secret leaks:** change it at its provider first, then in Parameter Store, and release again
([DEPLOYMENT.md, Changing a secret](DEPLOYMENT.md#changing-a-secret)). A secret that reached git stays in the
history, so changing it is the only fix.

---

## 10. What is not covered yet

In the order I would add them:

| # | Gap | Risk today | What to add |
|---|---|---|---|
| 1 | No secret scan | A key pasted into code reaches a public repository | GitHub secret scanning with push protection, plus gitleaks on pull requests |
| 2 | No check for known vulnerabilities before a release. The registry scans images, but nobody is told | A known hole in a package or base image goes live | `pnpm audit --prod` on pull requests and a Trivy scan after `images`. Block on critical issues that have a fix |
| 3 | Destructive migrations are caught only by a human reviewer | A dropped column breaks the running version or loses data | Fail a new migration that contains `DROP` or `ALTER COLUMN ... TYPE`, unless the pull request has the label `db-destructive-approved` |
| 4 | Nothing runs when there are no changes | New vulnerabilities and hand-made schema changes go unseen | A weekly scheduled run: scans, plus `prisma migrate diff` against production |
| 5 | No linting for the API and website | Bugs that types miss | A `lint` script in both packages |

---

## 11. When a job fails

| Job | Look here first |
|---|---|
| `Format, types, lint, tests` | Run `pnpm format`, `pnpm typecheck`, `pnpm lint` and `pnpm test` locally. They are the same commands |
| `Database migrations`: already merged | You edited an old migration. Undo that and add a new one |
| `Database migrations`: schema differs | Run `pnpm db:migrate` and commit the new folder |
| `Database migrations`: a database with rows | The new migration does not work when a table has rows. Give a new required column a default, or fill it first |
| `Terraform and server scripts` | Run `terraform fmt -recursive`, `validate -no-tests` and `test` in the folder it names |
| `Build … image`: could not assume role | `AWS_ACCOUNT_ID` is missing or wrong, or `infra/terraform/global` was not applied |
| `Approval and settings are in place` | The `production` environment has no required reviewers or is open to every branch, or a domain variable is missing: [DEPLOYMENT.md, step 3](DEPLOYMENT.md#3-set-up-github) |
| `Rehearse the release` | The job log includes container logs, which contain only made-up data |
| `Deploy to production`: not authorized to assume the role | GitHub's identity does not match the role. CloudTrail shows the value it sent, in the failed `AssumeRoleWithWebIdentity` event |
| `Deploy to production`: a setting is missing | Add it with `put-secrets.mjs` and run the job again |
| `Deploy to production`: another release is running | Two runs were approved at the same time. Run this job again when the other one is done |
| `Deploy to production`: migration failed | Nothing was released. Read `/opt/agahani/last-migration.log` on the server |
| `Deploy to production`: not healthy | The previous version is running again. Read `/opt/agahani/last-failed-release.log` on the server |
| `Check the live site from outside` | The new version is live but not reachable: DNS, certificate or firewall |

## 12. Cheat sheet

| I want to… | Do this |
|---|---|
| Get CI on my branch | Open a pull request (a draft is fine) |
| Release | Merge to `main` → newest **Deploy** run → **Review deployments** → approve |
| Undo a release | **Deploy → Run workflow** with the earlier commit SHA → approve |
| Change the database | Edit `schema.prisma` → `pnpm db:migrate` → commit both |
| Undo damaged data | [Runbook A](AWS_ARCHITECTURE.md#runbook-a-undo-a-mistake) |
| Change a public website value | Change the repository variable, then merge a commit to `main` |
| Change an API secret | [DEPLOYMENT.md, Changing a secret](DEPLOYMENT.md#changing-a-secret) |
| See which version is live | `aws ssm get-parameter --name /agahani/production/current-version` |
| Change something in AWS | Edit `infra/terraform`, open a pull request, then run `terraform apply` yourself |
