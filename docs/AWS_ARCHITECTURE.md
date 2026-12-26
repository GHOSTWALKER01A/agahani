# Agahani on AWS: architecture, Terraform, backups and recovery

How Agahani runs on AWS, how Terraform builds it, how the data is protected, and the steps to get it
back. How code gets there is in [CICD.md](CICD.md). Setup and daily commands are in
[DEPLOYMENT.md](DEPLOYMENT.md). The Terraform commands are in
[infra/terraform/README.md](../infra/terraform/README.md).

> **Status, 26 December 2026.** Everything described here is written: Terraform, the pipeline, the server scripts,
> backups and alarms. It was tested on a developer machine against a simulated AWS, except for the changes of 26 December. **Nothing has been created in a
> real AWS account yet**, so section 12 lists what to prove there before go-live.
>
> This repository is public. Do not add account numbers, IP addresses or instance IDs to this page.

**Goal:** one small server in Mumbai, for about ₹5,000 a month, where:

- everything in AWS is created by Terraform and can be rebuilt from the repository;
- the server holds nothing that cannot be replaced;
- at most one hour of data is lost, and most failures are fixed within an hour.

---

## 1. Summary

| | |
|---|---|
| **Runs on AWS** | One `t3a.small` in ap-south-1 (Mumbai) with Docker Compose: Caddy, API, dashboard, website |
| **Runs outside AWS** | PostgreSQL on Supabase Pro, also in Mumbai |
| **Terraform builds** | Network, server, image registry, backup storage, alarms, and the access GitHub uses |
| **Way in** | AWS Systems Manager only. SSH is closed, and GitHub stores no AWS key |
| **Data at risk** | At most the last hour, if the Supabase project is lost |
| **Cost** | About ₹4,100 a month, or about ₹4,850 with 18% GST ([section 13](#13-monthly-cost)) |

---

## 2. What runs, and where the data lives

The design follows from this table: **the database is the only thing that cannot be recreated.** So the
server needs no separate data disk and no disk snapshots, and losing it means a rebuild, not a restore.

| Data | Where | If the server is lost |
|---|---|---|
| Farmers, FPOs, leads, stock, assistance, audit log, sign-ins | Supabase Postgres | Not affected |
| App images | Image registry | Not affected |
| API secrets | Parameter Store. Each release copies them to `api.env` on the server | Not affected |
| Pre-release dumps | `/opt/agahani/backups` | **Lost.** They exist to undo a bad migration |
| Lead spreadsheet (`agahani-leads.xlsx`) | Docker volume `api-exports` | Rebuilt from the database |
| Lead sheet settings saved in the dashboard | Supabase Postgres | Not affected |
| HTTPS certificates | Docker volume `caddy-data` | Issued again automatically |
| Lab report files | Not stored. The database keeps the file name, its hash and the extracted results | Keep the original PDFs elsewhere |

---

## 3. Decisions

| # | Decision | Choice | Why, and what it costs |
|---|---|---|---|
| D1 | Database | **Supabase Pro**, Mumbai | The app is already tuned for it. $25 a month includes daily backups, kept 7 days. Postgres on our own server would save about ₹2,300 a month, but needs a bigger server, a data disk, continuous log shipping and restore tests, all maintained by us |
| D2 | Server | **One `t3a.small`** (2 vCPU, 2 GB), x86 | The three app containers used about 230 MB idle. x86 matches GitHub's standard runners, so images build at normal speed |
| D3 | Registry | **ECR** | The server pulls with its own role, so no registry password has to be sent to it |
| D4 | Way in | **Systems Manager**, no SSH | Port 22 is closed, and there is no long-lived key in GitHub that could leak |
| D5 | Who runs `terraform apply` | **A person, from a laptop.** CI only checks | Applying from CI needs an administrator role that GitHub can reach |
| D6 | Secrets | **Parameter Store**, never in Terraform | Terraform would write any secret it handles into its state file |
| D7 | Environments | **Production only** | A second server and database would add most of the cost again. The rehearsal, the approval and the automatic rollback stand in for staging |
| D8 | Losing up to an hour of data | **Accepted**, instead of point-in-time recovery | Hourly dumps cost almost nothing. Point-in-time recovery would add about ₹9,300 a month |
| D9 | Second region | **Copies of the database dumps in ap-south-2** (Hyderabad), no standby server | Costs very little and keeps the data in India. Recovery from a regional outage takes hours |

---

## 4. Target architecture

```mermaid
flowchart TB
    users([Farmers, customers, staff]) --> dns["DNS: agahani.in, www, dashboard"]
    dns --> eip[Elastic IP]
    subgraph aws ["AWS ap-south-1, Mumbai"]
      eip --> caddy
      subgraph ec2 ["EC2 t3a.small, Ubuntu 24.04, Docker Compose"]
        caddy["Caddy<br/>ports 80 and 443"] --> web["website :3000"]
        caddy --> dash["dashboard :3001"]
        caddy -- "/backend/*" --> api["API :4000<br/>and scheduled jobs"]
        web -- "page data" --> api
        timers["Timers:<br/>hourly dump, daily restore test"]
      end
      ecr[(ECR images)] --> ec2
      params[(Parameter Store)] --> ec2
      ssm[Systems Manager] --> ec2
      timers --> s3[("S3 backups<br/>versioned, locked 7 days")]
      ec2 -- metrics, logs --> cw[CloudWatch] --> sns[SNS email]
    end
    api --> db[("Supabase Postgres<br/>Mumbai")]
    timers --> db
    api --> ext["SMTP, Twilio, WhatsApp,<br/>Google, Microsoft 365, data.gov.in"]
    s3 -- copy --> s3dr[("S3 copy<br/>ap-south-2")]
    gh["GitHub Actions"] -- "after approval:<br/>one-hour role" --> ssm
    gh -- "before approval:<br/>push images" --> ecr
```

### 4.1 Containers

| Service | Image | Reachable from | Memory limit |
|---|---|---|---|
| `caddy` | `caddy`, exact version in `compose.yaml` | The internet, ports 80 and 443 | – |
| `web` | `agahani-web:<sha>` | Caddy | 512 MB |
| `dashboard` | `agahani-dashboard:<sha>` | Caddy | 512 MB |
| `api` | `agahani-api:<sha>` | Caddy, `web` and `dashboard`, as `/backend/*` | 768 MB |
| `migrate`, `backup` | API image; `postgres`, exact version in `compose.yaml` | Nothing. They run once and exit | – |

The API has no public port. Caddy sends `/backend/*` straight to it, except `/backend/health/*`, which goes through
Next.js so that the health check tests the whole route. So a request passes one or two proxies, and
`TRUST_PROXY_HOPS` is 2. That is safe because Caddy replaces any `X-Forwarded-For` a visitor sends.

### 4.2 Files on the server

```
/opt/agahani/
  .env               domains and image names, from Parameter Store
  api.env            API secrets, from Parameter Store, readable by root only
  compose.yaml, caddy/, *.sh, backup/, systemd/, cloudwatch-agent.json
                     from the API image, replaced at every release
  .live/             the settings of the running version, for the automatic rollback
  .current-version   the commit that is live
  backups/           the 7 newest pre-release dumps, none older than 35 days
  last-migration.log output of the last migration
  last-failed-release.log
                     what the containers logged before the last automatic rollback
/var/log/agahani/    output of the backup jobs
```

### 4.3 Database connections

| Setting | Use | Supabase address |
|---|---|---|
| `DATABASE_URL` | The running API | Shared pooler in transaction mode (port 6543) with `?pgbouncer=true`. The API uses up to 5 connections |
| `DIRECT_URL` | Migrations, dumps and restores | Shared pooler in session mode (port 5432) |

Supabase's direct address is IPv6 only without a paid add-on. The pooler works over IPv4 on every plan.

---

## 5. Terraform

### 5.1 Layout

```
infra/terraform/
├── bootstrap/            run once: the S3 bucket that holds Terraform's state
├── global/               once per account: GitHub's access, ECR, budget, audit trail
├── production/           the environment: calls the modules below
│   └── tests/            for production and for every module
└── modules/
    ├── network/          VPC, one public subnet, security group
    ├── server/           EC2, Elastic IP, the server's role
    ├── backup/           locked S3 bucket and its copy in ap-south-2
    ├── monitoring/       log groups, alarms, email alerts, outside health check
    └── deploy_access/    the role and the one command that GitHub may use
```

`global` is separate so that `production` can be applied a second time in another region (runbook D) without
creating account-wide things twice.

### 5.2 Rules for every folder

| Topic | Rule |
|---|---|
| Versions | Terraform 1.11 or newer, AWS provider 6.x, lock files committed |
| State | One private, versioned S3 bucket, one key per folder, locked with `use_lockfile`. DynamoDB locking is deprecated |
| Tags | `Project=agahani`, `Environment=production`, `ManagedBy=terraform` on everything |
| Names | `agahani-<thing>`; buckets also end in the account number, because their names are global. Another `name` builds a second copy next to the first |
| Secrets | None in variables, outputs or state |
| Accidents | `prevent_destroy` on the state and backup buckets; termination protection on the server |
| Surprise rebuilds | Ignore changes to the Ubuntu image and first-boot script. Otherwise each new Ubuntu release plans a new server |

### 5.3 `global/`

| Resource | Settings |
|---|---|
| GitHub identity provider | `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com` |
| Role `agahani-github-images` | Push to the three ECR repositories. Only from `main` |
| ECR | `agahani-api`, `agahani-dashboard`, `agahani-web`; tags cannot be overwritten; scan on push; keep the newest 50 builds of each. Every merge to `main` is one, released or not |
| Budget | Email when 80% of the monthly limit is spent, or when the forecast goes over it |
| CloudTrail (only with `dedicated_account`) | Management events, kept 1 year |
| Account defaults (only with `dedicated_account`) | New disks encrypted, S3 public access blocked, IMDSv2 required |

`dedicated_account = true` is for an AWS account that runs nothing except Agahani. Those settings reach every
project in the account, and could break one that relies on a public bucket, for example.

### 5.4 Modules

**`network`**
- VPC with one public subnet in one fixed availability zone.
- Inbound: TCP 80, TCP 443 and UDP 443 (HTTP/3). **No port 22.** Outbound: everything, because the API
  calls Supabase, SMTP, Twilio, Google and others.

**`server`**
- Ubuntu 24.04, `t3a.small`, 30 GB encrypted gp3 disk, Elastic IP.
- CPU credits **Unlimited**. A new server starts without credits. With the "standard" setting it would run at 20% of
  its speed, and a release could miss its health checks. The possible extra cost is in
  [section 13](#13-monthly-cost).
- IMDSv2 required with a hop limit of 1. Containers cannot read the server's AWS credentials, and none of
  them needs to.
- First boot runs `deploy/host-bootstrap.sh`: Docker, the AWS CLI, the CloudWatch agent, 2 GB of swap and
  automatic security updates. It does not deploy the app; the pipeline does.
- The server's role may:

| May | May not |
|---|---|
| Be managed by Systems Manager | – |
| Pull from the three ECR repositories | Push images |
| Read `/agahani/production/*`; write only `/agahani/production/current-version` | Read any other parameter. AWS's own policy for Systems Manager allows that, so an explicit ban takes it back |
| Add new objects to the backup bucket and read them | Delete or overwrite objects, or change locks, lifecycle or bucket settings |
| Send metrics and logs | – |

**`backup`**
- Bucket with versioning and Object Lock: governance mode, 7 days. A person with a special permission can
  override the lock. The server and GitHub cannot.
- Nobody can upload to a name that is already taken. The bucket refuses every upload without `If-None-Match: *`.
  Otherwise a bad dump could replace a good one, and the good one would expire a day after its lock ends.
- Expiry: hourly dumps after 8 days, daily dumps after 35 days. Old versions go one day later.
- A copy of each dump goes to a second locked bucket in ap-south-2. The daily restore test fails if S3 did not
  copy the dump.
- The daily limit is short on purpose. Dumps contain farmers' personal data, including people who later
  withdraw consent, and the DPDP retention notice should state the same number.

**`monitoring`**: see [section 10](#10-monitoring).

**`deploy_access`**: see [section 7](#7-the-release-path-through-aws).

### 5.5 Tests (no AWS account needed)

The CI job `infra` runs `terraform fmt`, `validate -no-tests` and `test`, and a Trivy scan. The tests use a pretend AWS and
fail if someone changes one of these:

- only ports 80 and 443 are open;
- the disk is encrypted, IMDSv2 is required, and containers cannot reach the server's credentials;
- the server cannot delete backups or read other projects' parameters;
- dumps are locked for a week in both regions, cannot expire while they are locked, and cannot be overwritten;
- GitHub's production role trusts only the `production` environment of this repository, can start only
  `agahani-deploy`, and that accepts nothing but a commit SHA;
- alarms treat a missing backup report as a failure;
- nothing account-wide is changed unless `dedicated_account` is on.

Not covered: whether AWS itself accepts the permission policies. `validate-policies.mjs` asks AWS that. Run it once
you are signed in, before the first apply.

---

## 6. Secrets in Parameter Store

One encrypted parameter for each API setting, under `/agahani/production/api/`. Standard parameters are free and
hold up to 4 KB each. `deploy/tools/put-secrets.mjs` writes them from a file
([DEPLOYMENT.md, step 5](DEPLOYMENT.md#5-save-the-secrets)).

| Group | Keys |
|---|---|
| Required | `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `OTP_PEPPER`, `FIELD_ENCRYPTION_KEY`, and SMTP or Twilio |
| Optional services | `GOOGLE_*`, `LEADS_*`, `MS365_*`, `WHATSAPP_*`, `AGORA_*`, `TURNSTILE_SECRET_KEY`, `DATA_GOV_API_KEY`, `ANTHROPIC_API_KEY` |
| Set by `compose.yaml`, not here | `NODE_ENV`, `CORS_ORIGINS`, `DASHBOARD_URL`, `WEB_URL`, `COOKIE_SECURE`, `TRUST_PROXY_HOPS`, `SWAGGER_ENABLED`, `SEED_DEMO_DATA` |

At each release the server reads them all and writes `api.env` with mode 600. It stops before touching anything if a
required one is missing or a value has more than one line. Docker takes the values as they are, so `$`, `#` and
quotes in a password are safe.

Settings that are not secret (domains, image registry, backup bucket) are in `/agahani/production/config/`, written
by Terraform.

**Never change `FIELD_ENCRYPTION_KEY` directly.** Stored bank numbers become unreadable. Use the rotation
steps in [RUNBOOKS.md](RUNBOOKS.md). Keep a copy in a password manager, outside AWS and Supabase.

---

## 7. The release path through AWS

```mermaid
sequenceDiagram
    participant R as Reviewer
    participant GH as GitHub production job
    participant IAM as AWS IAM
    participant SSM as Systems Manager
    participant S as Server
    R->>GH: approve
    GH->>IAM: identity token for environment "production"
    IAM-->>GH: role for one hour
    GH->>SSM: run document agahani-deploy, Version = commit
    SSM->>S: start as root, no open port
    S->>S: copy the release scripts out of the API image
    S->>S: release.sh: write api.env from Parameter Store
    S->>S: deploy.sh: pull, back up, migrate, switch, check
    S-->>SSM: result
    SSM-->>GH: success or failure
    GH->>GH: check both live domains
```

Two choices make this narrow:

1. **AWS checks the approval too.** GitHub puts the environment name in the identity token, and a job gets a
   `production` token only after a reviewer approves. The role accepts nothing else, so a job on another
   branch, or one without the environment, cannot use it.
2. **GitHub can run one command, not any command.** The role may start only the document `agahani-deploy`,
   whose single input must be a 40-character commit SHA. It cannot open a shell on the server.

The trust policy of `agahani-github-production`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<account-id>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:GHOSTWALKER01A@183542906/agahani@1473018691:environment:production"
        }
      }
    }
  ]
}
```

> **The numbers in `sub` matter.** Repositories created after 15 July 2026 get a subject that includes the
> owner and repository IDs, and this one was created in November 2026. Most examples online still show the
> old form, `repo:OWNER/REPO:environment:production`, which would be refused here. GitHub documents the new
> form with a branch, so confirm the environment form on the first run: the failed
> `AssumeRoleWithWebIdentity` event in CloudTrail shows the exact value sent.

Systems Manager returns only the first 24,000 characters of output, so the full log also goes to CloudWatch, in
`/agahani/production/deploy`.

---

## 8. Backups

| Layer | What | How often | Where | Kept |
|---|---|---|---|---|
| 1 | Whole database | Daily | Supabase, with the Pro plan | 7 days |
| 2 | `public` schema dump | Before each release | The server | Newest 7, at most 35 days |
| 3 | `public` schema dump | Every hour; one a day kept longer | S3, locked, copied to ap-south-2 | 8 days; daily 35 days |
| 4 | Secrets | On change | Parameter Store, plus a copy in the password manager | Always |
| 5 | Code, images, infrastructure | On change | GitHub, ECR, Terraform state | Always |

**Why layer 3 is needed.** Supabase deletes a project's backups together with the project. One wrong click,
or one stolen login, removes both. A locked copy in a different company's account survives that.

**The two jobs** (systemd timers on the server):

| Job | When | What it does | Reports |
|---|---|---|---|
| `agahani-db-dump` | Hourly, at :20 | Records row counts of the append-only tables, runs `pg_dump`, checks that the file can be read, uploads it with the row counts, deletes the local copy and pre-release dumps older than 35 days | `DbDumpOk` |
| `agahani-restore-test` | Daily, 04:30 IST | Downloads the newest dump from S3, restores it into a throwaway Postgres with no network, and checks that `activity_logs`, `stock_movements`, `assistance_repayments` and `consent_history` have at least the recorded rows. Then waits until S3 has copied the dump to ap-south-2 | `RestoreTestOk` |

Both are in `deploy/server/backup`. An alarm fires when a report is missing, so a job that silently stops is noticed
too. A dump never runs at the same time as a release.

### What each failure costs

These are targets. Replace them with measured times after the drills in section 12.

| Failure | What to do | Data lost | Downtime |
|---|---|---|---|
| A container crashes | Docker restarts it | None | Under a minute |
| AWS hardware fails | AWS restarts the server elsewhere, same address | None | 5–15 min |
| Bad release | Automatic rollback, or [CICD.md, section 7](CICD.md#7-rolling-back) | None | About 5 min |
| Bad migration, wrong edit or deletion | Runbook A | None, if the dump is from before the mistake | None |
| Server broken or compromised | Runbook B | None | 30 min |
| Supabase project lost | Runbook C | Up to 1 hour | 1–2 hours |
| Mumbai region down | Runbook D | Up to 1 hour | Several hours |

To lose less than one hour, Supabase's point-in-time recovery loses at most two minutes, but adds about $100 a
month.

---

## 9. Recovery runbooks

All commands on the server start in a [root shell there](DEPLOYMENT.md#open-a-shell-on-the-server).

### Before and after any database restore

1. **Stop the API first.** It sends messages and runs jobs on its own:

   ```bash
   cd /opt/agahani && export IMAGE_TAG=$(cat .current-version)
   docker compose stop api
   ```

2. **Note who was erased,** if the damaged database can still be read. An older dump brings erased farmers
   back:

   ```sql
   SELECT code FROM farmers WHERE "firstName" IN ('[ERASED]', '[WITHDRAWN]');
   ```

3. Restore (runbook A or C).
4. **Cancel broadcasts that were due or being sent.** In the restored data they look unsent, and the API would send
   them to farmers again within five minutes of starting. Compare with Twilio or WhatsApp if you are not sure:

   ```sql
   UPDATE broadcasts SET status = 'CANCELLED'
   WHERE status = 'SENDING' OR (status = 'SCHEDULED' AND "scheduledFor" <= now());
   ```

5. Start the API: `docker compose start api`.
6. **Erase again** every farmer from step 2 who is back (**Dashboard → Farmers**, or
   `POST /api/v1/farmers/:id/erase`).
7. **Fill the gap.** Leads that came in after the dump are still in the connected Google Sheet or Excel file.
   Field officers must enter other records again.

### Runbook A: undo a mistake

For a wrong edit, a deletion, or a migration that damaged some rows. Production keeps running. You load the
dump into a separate database and copy back only what is missing.

```bash
cd /opt/agahani && export IMAGE_TAG=$(cat .current-version)
ls -lt backups/            # dumps from before each release

# Or take the newest hourly dump from before the mistake
source .env && export AWS_REGION
aws s3 ls "s3://$BACKUP_BUCKET/hourly/"
aws s3 cp "s3://$BACKUP_BUCKET/hourly/<file>.dump" backups/

# A throwaway database with no network. It can never reach production.
docker run -d --name agahani-scratch --network none -m 256m \
  -e POSTGRES_PASSWORD=scratch -v /opt/agahani/backups:/backups:ro postgres:18-alpine
sleep 15
docker exec agahani-scratch pg_restore -U postgres --dbname=postgres --schema=public --no-owner /backups/<file>.dump

# Look for the lost rows
docker exec -it agahani-scratch psql -U postgres
```

Copy rows back. This example returns one deleted lead. It fails without changing anything if that row still
exists:

```bash
docker exec agahani-scratch psql -U postgres -qc \
  "\copy (SELECT * FROM leads WHERE code = '<code>') TO STDOUT" |
docker compose run --rm -T backup sh -c \
  'psql "${DIRECT_URL%%\?*}" -c "\copy leads FROM STDIN"'

docker rm -fv agahani-scratch      # and delete the dump you copied from S3
```

Copy parent rows before the rows that point to them, for example `farmers` before `assistance_records`. This
works only while the table still has the same columns as in the dump.

To put the **whole** database back instead, use
[DEPLOYMENT.md, Restoring a backup](DEPLOYMENT.md#restoring-a-backup) and the steps above.

### Runbook B: the server is lost, broken or compromised

The database is not on the server, so nothing has to be restored.

1. In `infra/terraform/production/terraform.tfvars`, set `termination_protection = false` and run
   `terraform apply`.
2. Replace only the server:

   ```bash
   terraform plan -replace=module.server.aws_instance.this -out=tfplan
   terraform apply tfplan
   ```

3. Set `termination_protection = true` again and apply.
4. The Elastic IP moves to the new server, so DNS does not change. After about five minutes, the server has
   prepared itself. Run **Actions → Deploy → Run workflow** with the SHA that was live, and approve. This prints
   the SHA: `aws ssm get-parameter --name /agahani/production/current-version`

   If the pull fails because that version is no longer in the registry (it keeps the newest 50 builds), run the
   workflow without a version. That builds and releases `main`.

**If it was compromised,** first take a snapshot of its disk for the investigation, because step 2 deletes the
disk. Afterwards, change every secret at its provider: the Supabase password, `JWT_ACCESS_SECRET`,
`OTP_PEPPER`, SMTP, Twilio, Google, WhatsApp and the rest. Changing `JWT_ACCESS_SECRET` ends current sign-ins
within minutes; revoke the refresh sessions as in [RUNBOOKS.md, section 7](RUNBOOKS.md). Rotate
`FIELD_ENCRYPTION_KEY` with its own procedure.

### Runbook C: the Supabase project is lost

1. Stop the API (above).
2. Create a new Supabase project in **Mumbai** and turn the **Data API** off.
3. Save the new `DATABASE_URL` and `DIRECT_URL` with `put-secrets.mjs`, and also write them into
   `/opt/agahani/api.env` on the server.
4. Copy the newest good dump from S3 to `/opt/agahani/backups/` (runbook A shows how) and load it:

   ```bash
   docker compose run --rm backup sh -c \
     'pg_restore --schema=public --no-owner --dbname="${DIRECT_URL%%\?*}" /backups/<file>.dump'
   ```

5. Cancel past broadcasts (above), then start the API with the new settings: `docker compose up -d api`.
6. Check sign-in, a farmer record, and that a bank number can be revealed. That last check proves
   `FIELD_ENCRYPTION_KEY` is still the right one.

### Runbook D: the Mumbai region is down

Both the server and Supabase are in Mumbai, and Supabase has no other region in India.

1. Terraform's state is in Mumbai too, so use a separate copy of the repository with a local state: delete
   `production/backend.tf` there.
2. Apply `production` with `name = "agahani-recovery"`, `region = "ap-south-2"`, `registry_region = "ap-south-2"`
   and `copy_backups_to_second_region = false`. Apply `global` in the same way for the registry, without its IAM
   parts, which already exist.
3. Build the three images from the live commit and push them. The Mumbai registry is not copied.
4. Create a small RDS PostgreSQL in ap-south-2. The alternative is a Supabase project in Singapore, which
   moves personal data out of India. Decide that with counsel **before** it is needed.
5. Download the newest dump from the copy bucket in ap-south-2 with your own AWS sign-in and load it, then save the secrets with
   `AWS_REGION=ap-south-2`.
6. Release from your computer: `AWS_REGION=ap-south-2 DOCUMENT=agahani-recovery-deploy bash deploy/ci/run-release.sh <sha>`,
   and point DNS at the new address.

This runbook is an outline. It has not been rehearsed, and it takes hours.

---

## 10. Monitoring

Alerts go by email through SNS. The numbers stay inside CloudWatch's free allowance of 10 alarms and 10
custom metrics, unless other projects in the account already use it.

| Alarm | Fires when | Usual cause |
|---|---|---|
| `agahani-site-down` | `https://agahani.in/backend/health/ready` fails from outside for about 2 minutes | Anything: container, Caddy, database, DNS |
| `agahani-server-frozen` | The operating system does not respond for 3 minutes. **AWS then restarts the server** | Out of memory, or a full disk |
| `agahani-memory-high` | Over 90% for 15 minutes, or no numbers arrive | Time for `t3a.medium` |
| `agahani-disk-filling-up` | Over 80% | Old images or logs |
| `agahani-cpu-credits-low` | Below 50 for 30 minutes | Steady load. After some hours AWS charges extra. Expected for a few hours after a new server is created |
| `agahani-no-database-dump` | No `DbDumpOk` for 2 hours | Supabase unreachable, or a changed password |
| `agahani-restore-test-failing` | No `RestoreTestOk` for 26 hours | A dump that cannot be restored, or was not copied to ap-south-2 |

If AWS's hardware fails, AWS moves the server by itself. That shows up as a short `site-down`.

The outside check goes through Caddy, the website, the API and the database, so it covers the whole path. Its
alarm must be created in us-east-1, because Route 53 publishes its metrics only there.

Emails and the outside check start with `live = true`, after the first release. Before that, every missing report
would send one.

Logs: release output for 90 days. Container logs for 14 days, because they can contain personal data.

---

## 11. App problems found while preparing this

They matter on any hosting.

| # | Problem | Status |
|---|---|---|
| F1 | Scheduled jobs used a PostgreSQL *session* lock through a connection *pool*. The unlock could reach a different connection, and then **all scheduled jobs stopped silently until the API restarted**. In a test with 5 connections, 39 of 40 runs were skipped | **Fixed.** [job-lock.ts](../apps/api/src/core/database/job-lock.ts) uses a row that expires after 5 minutes. All 40 runs pass |
| F2 | A broadcast cut off by a restart stayed `SENDING` forever, so some farmers never got the message | **Fixed.** The API finishes the current message before it stops, and the next run continues with the farmers who are still waiting, for up to 24 hours |
| F3 | Two nightly jobs had no time zone and ran 5½ hours late | **Fixed.** All jobs use Indian time |
| F4 | Lead sync settings saved in the dashboard go to a file on the server, and disappear when it is replaced | **Fixed.** They are in the database |

---

## 12. Checks before go-live, and drills

**Access**
- [ ] Only ports 80 and 443 answer from outside, and an admin session through Systems Manager works.
- [ ] From the server, deleting a backup object fails with `AccessDenied`. So does uploading one without
  `--if-none-match '*'`. With it, a name that is already taken gives `PreconditionFailed`.
- [ ] The newest dump is in the ap-south-2 bucket, and it is locked there.
- [ ] From the server, reading a parameter outside `/agahani/production/` fails with `AccessDenied`.
- [ ] A workflow on another branch cannot use the production role.
- [ ] `node ../validate-policies.mjs` reports no errors in `global` and `production`.
- [ ] `terraform plan` shows no changes right after `apply`.

**Releases**
- [ ] A normal release works end to end, with approval.
- [ ] A deliberately unhealthy version rolls back by itself, and the job is red.
- [ ] A rollback to an earlier SHA works.
- [ ] After a restart of the server, the site comes back by itself.

**App**
- [ ] Sign-in by email and SMS works; a lead from the website reaches the dashboard and the sheet.
- [ ] The stored IP address of a new lead is the visitor's, not a proxy's.
- [ ] Scheduled jobs ran on two days in a row without an API restart.

**Drills. Write down how long each took.**

| Drill | When | Safe on live data? |
|---|---|---|
| Runbook A into the scratch database, without copying back | Before go-live, then every 3 months | Yes |
| Stop the backup timer (`systemctl stop agahani-db-dump.timer`) for 2 hours; the alarm email must arrive | Before go-live, then every 3 months | Yes |
| Runbook B, replace the server | Before go-live, then yearly in a quiet hour | Yes, with downtime |
| Runbook C into a second, temporary Supabase project | Before go-live, then yearly | Yes. Delete the project afterwards, since it holds a full copy of the personal data |

---

## 13. Monthly cost

On-demand prices in Mumbai at ₹92.91 to the dollar, before free-tier credits.

| Item | USD | How sure |
|---|---|---|
| EC2 `t3a.small`, running all month | 8.98 | Looked up |
| 30 GB gp3 disk | 2.74 | Older third-party price. Check it |
| Public IPv4 address | 3.65 | Looked up |
| Supabase Pro, with its smallest compute size | 25.00 | Looked up |
| ECR, 50 images of each app at $0.10 per GB | up to 1.90 | One release is 376 MB, measured; less when layers repeat |
| S3 dumps in two regions | about 0.50 | Estimate for a small database |
| Outside health check with HTTPS | up to 1.50 | Looked up; may be covered by the free allowance |
| CloudWatch, CloudTrail, Parameter Store, SNS email | about 0 | Within free allowances |
| **Total** | **about 44.30** | **≈ ₹4,100, or ≈ ₹4,850 with 18% GST on everything** |

Not included: the domain, SMS, WhatsApp, email sending and Anthropic usage.

| Change | Effect a month, before GST |
|---|---|
| `t3a.medium` (4 GB) instead of `small` | + about ₹830, which goes over ₹5,000 with GST |
| Supabase point-in-time recovery (7 days) | + about ₹9,300 |

**If the CPU stays busy,** AWS charges for it. The price includes an average of 20% of each core over 24 hours, and
short bursts such as releases stay within that. Even with both cores fully busy, nothing is charged for about the
first six hours. After that it is about $0.08 (₹7) an hour, at $0.05 per core and hour. Confirm that price. The
`cpu-credits-low` alarm and the budget email warn you.

Confirm the figures in the AWS Pricing Calculator before you commit to them.

---

## 14. Risks and growth path

| # | Risk | What limits it |
|---|---|---|
| R1 | One server: when it is down, everything is down | Automatic hardware recovery, runbook B, alarms. Accepted for launch |
| R2 | 2 GB of memory is tight during a restore test or a release | Container limits, swap, the memory alarm. Next size up is one variable |
| R3 | Supabase is outside our control | Hourly dumps in our own account, runbook C |
| R4 | The server is compromised and tries to destroy the backups | It can add dumps, but not delete or overwrite them. Copies are in a second region, which it cannot reach |
| R5 | Terraform replaces the server by accident | Termination protection and ignored image changes. No data is on it anyway |
| R6 | A public repository exposes a secret | No AWS key or password in GitHub, no logs printed. Secret scanning is still to be added ([CICD.md, section 10](CICD.md#10-what-is-not-covered-yet)) |

**When Agahani grows, in this order:**

1. `t3a.medium`, by changing one variable.
2. Point-in-time recovery on Supabase, once losing an hour of field data is unacceptable.
3. Two servers behind a load balancer. Before that, the rate limits must move out of
   memory, because each API process counts its own requests today.

---

## 15. Decisions still open

1. **Backup retention:** are 35 days right for the DPDP notice?
2. **Regional outage:** may personal data move to Singapore, or must it stay in India?
3. **Alerts:** which email address receives alarms, and who approves releases besides you?
