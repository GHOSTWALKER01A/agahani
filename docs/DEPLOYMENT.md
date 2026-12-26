# Deployment

One EC2 server runs the website, dashboard and API in Docker. The database is Supabase. Terraform creates
everything in AWS, and GitHub Actions builds and releases every version. Nothing is built on the server.

This page is the setup and the daily commands. [CICD.md](CICD.md) explains the pipeline step by step.
[AWS_ARCHITECTURE.md](AWS_ARCHITECTURE.md) explains the AWS design, backups and disaster recovery.

```
pull request   CI: format, types, lint, tests, build, migrations, Terraform
merge to main  CI -> build 3 images -> rehearse the release -> WAIT FOR APPROVAL -> production
```

| File | Purpose |
|---|---|
| `.github/workflows/ci.yml` | Checks |
| `.github/workflows/deploy.yml` | Build, rehearsal, approval, release, rollback |
| `infra/terraform/` | Everything in AWS |
| `deploy/host-bootstrap.sh` | First boot of the server. Terraform passes it to AWS |
| `deploy/server/` | What runs on the server: containers, `release.sh`, `deploy.sh`, backups. Shipped inside the API image |
| `deploy/rehearse.sh` | Tries a release on a throwaway stack |
| `deploy/tools/put-secrets.mjs` | Copies the API's secrets to AWS |

## One-time setup

You need an AWS account, the domain, and accounts for Supabase and for SMTP or Twilio.

### 1. Create the AWS parts

Follow [infra/terraform/README.md](../infra/terraform/README.md#first-install). It ends with
`terraform apply` in `infra/terraform/production`, with `live = false`.

AWS then sends two emails with the subject "AWS Notification - Subscription Confirmation". Click the link in
both, or alarms cannot reach you.

### 2. Point the domain at the server

`terraform output dns_records` prints three `A` records. Create them at your domain provider. Caddy cannot get
HTTPS certificates until they work.

### 3. Set up GitHub

**Settings -> Environments -> New environment -> `production`**

- **Required reviewers**: add the people who may approve a release. Leave "Prevent self-review" off if
  you work alone.
- **Deployment branches**: only `main`. The pipeline refuses to run if every branch is allowed.
- Turn off "Allow administrators to bypass configured protection rules".

**Settings -> Secrets and variables -> Actions**

| Kind | Name | Value |
|---|---|---|
| Secret | `AWS_ACCOUNT_ID` | The 12-digit account number. It is a secret so that GitHub hides it in the public logs |
| Variable | `WEB_DOMAIN` | `agahani.in` |
| Variable | `DASHBOARD_DOMAIN` | `dashboard.agahani.in` |
| Variable | Any `NEXT_PUBLIC_*` from `apps/web/.env.example` | Built into the website, so a change needs a new commit on `main` |

There is no AWS key to store. GitHub proves its identity to AWS for each job.

**Settings -> Branches**: protect `main` and require the CI checks to pass.

> Required reviewers need a **public** repository on GitHub Free, Pro and Team. If this repository
> becomes private on one of those plans, the approval disappears. The pipeline checks for it and refuses
> to deploy without it.

Actions logs of a public repository are public too. Do not add steps that print API logs or data.

### 4. Create the database

Create a **new** Supabase project for production in Mumbai, on the Pro plan. The first release creates all
tables. Both connection strings use the shared pooler:

| Setting | Port |
|---|---|
| `DATABASE_URL`, for the running API | 6543 (transaction mode), ending in `?pgbouncer=true` |
| `DIRECT_URL`, for migrations and backups | 5432 (session mode) |

Turn off the **Data API** in the project's API settings. The apps do not use it, and while it is on, tables
without row-level security can be read with the project's public key.

To reuse a database whose tables were made with `prisma db push`, the first release stops with error
`P3005`. Mark each migration the database already contains as applied, then deploy again. In a
[shell on the server](#open-a-shell-on-the-server):

```bash
export IMAGE_TAG=<commit-sha>
docker compose run --rm migrate ./node_modules/.bin/prisma migrate resolve --applied <migration-name>
```

### 5. Save the secrets

```bash
cp apps/api/.env.example deploy/api.env                     # git ignores this copy. Fill it in
node deploy/tools/put-secrets.mjs deploy/api.env            # shows what would be saved
node deploy/tools/put-secrets.mjs deploy/api.env --apply
```

- Required: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `OTP_PEPPER`, `FIELD_ENCRYPTION_KEY`, and SMTP or
  Twilio.
- `deploy/server/compose.yaml` sets `NODE_ENV`, `CORS_ORIGINS`, `COOKIE_SECURE`, `TRUST_PROXY_HOPS` and similar
  settings itself. Values for them in this file are ignored.
- Leave `COOKIE_DOMAIN` empty. The sign-in cookie then belongs to the dashboard's address only.
- The tool runs the API's own check first, so a missing or incomplete setting is reported before anything is saved.
  It needs `pnpm install` and Node 22.18 or newer.

Put the file in your password manager, then delete it from your computer. `FIELD_ENCRYPTION_KEY` matters most:
without it, stored bank numbers cannot be read.

### 6. First release

Merge to `main` and approve the run. Then, in a [shell on the server](#open-a-shell-on-the-server):

```bash
# The first admin (SEED_ADMIN_EMAIL from step 5)
docker compose run --rm migrate ./node_modules/.bin/tsx prisma/seed.ts

# One backup and one restore test now, instead of waiting for the timers
systemctl start agahani-db-dump && systemctl start agahani-restore-test
tail -4 /var/log/agahani/backup.log
```

The last line must say "restore test passed".

### 7. Turn on the alarms

Set `live = true` in `infra/terraform/production/terraform.tfvars` and run `terraform apply`. This starts the
check of the site from outside and the alarm emails.

Before real farmer data goes in, work through the
[checks before go-live](AWS_ARCHITECTURE.md#12-checks-before-go-live-and-drills) and
[GO-LIVE-CHECKLIST.md](GO-LIVE-CHECKLIST.md).

## Releasing

1. Merge a pull request to `main`.
2. Open the run under **Actions -> Deploy**. When it says "Waiting", choose **Review deployments**.
3. Approve the newest run and reject the older ones. An older one would stop by itself, so an old version never
   replaces a newer one.

Containers are replaced in place, so expect a pause of a few seconds. Caddy holds requests for up to 30 seconds
while a container restarts.

| If this fails | What happens |
|---|---|
| Pull, backup or migration | The running version is not touched |
| Health check | The previous version is started again, with its settings; migrations stay applied |

## Rolling back

**Actions -> Deploy -> Run workflow**, enter the full commit SHA of an earlier release, then approve.
It reuses the images already built for that commit, so there is no build to wait for. The registry keeps the
newest 50 builds, released or not. The database is not rolled back.

## Changing a secret

1. Put the new value in the file with **all** settings (the copy from your password manager) and run
   `put-secrets.mjs` with `--apply`.
2. Release the live version again: **Actions -> Deploy -> Run workflow** with its SHA, then approve. This prints
   the SHA: `aws ssm get-parameter --name /agahani/production/current-version`

If the API does not start with the new value, the server goes back to the old one by itself. Correct the value in
Parameter Store before the next release.

Never change `FIELD_ENCRYPTION_KEY` this way. Use the rotation steps in [RUNBOOKS.md](RUNBOOKS.md).

## Changing the database

1. Edit `schema.prisma`, run `pnpm db:migrate`, and commit the new folder in `prisma/migrations`.
2. Never edit a merged migration. Add another one. CI blocks both mistakes.
3. Migrations run while the old version is still serving, and a rollback keeps them. So add columns first
   and remove old ones in a later release, once nothing uses them.

## Open a shell on the server

There is no SSH. In the AWS console, choose **EC2 -> the server -> Connect -> Session Manager**. Or from your
computer, with the
[Session Manager plugin](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html):

```bash
aws ssm start-session --target <instance_id>      # terraform output instance_id
```

Then always start with:

```bash
sudo -i
cd /opt/agahani && export IMAGE_TAG=$(cat .current-version)
```

## When something is wrong

```bash
docker compose ps
docker compose logs --tail 100 api
cat last-migration.log             # after a failed migration
cat last-failed-release.log        # after an automatic rollback
tail -20 /var/log/agahani/backup.log
systemctl list-timers 'agahani-*'
```

Release output, container logs and backup logs are also in CloudWatch, in the log groups
`/agahani/production/deploy`, `containers` and `backup`. Use those when the server itself cannot be reached.

## If a migration fails

Nothing is released and the site keeps running, but Prisma then refuses every later deploy (error `P3009`)
until you tell it the failed migration was undone:

1. Read `/opt/agahani/last-migration.log` on the server. A failed migration normally leaves no changes
   behind, because PostgreSQL undoes the whole file. Check this if the file contains its own `COMMIT`.
2. Mark it as undone, using the commit SHA that failed:

   ```bash
   export IMAGE_TAG=<commit-sha>
   docker compose run --rm migrate ./node_modules/.bin/prisma migrate resolve --rolled-back <migration-name>
   ```

3. Fix that migration in a pull request and release again. This is the one case where editing a merged
   migration is right, so CI will flag it and a repository admin has to merge it.

## Restoring a backup

| Dumps | Where | Use |
|---|---|---|
| The newest 7 from before a release, at most 35 days old | `/opt/agahani/backups` on the server | Undo a bad migration |
| Hourly for 8 days, daily for 35 days | The S3 bucket from `terraform output backup_bucket` | Everything else |

To copy one from S3 to the server, in a shell there:

```bash
source .env && export AWS_REGION
aws s3 ls "s3://$BACKUP_BUCKET/hourly/"
aws s3 cp "s3://$BACKUP_BUCKET/hourly/<file>.dump" backups/
```

Dumps contain personal data. Do not copy them anywhere else, and delete the copy afterwards.

**To get back a few rows,** do not replace the database. Use
[runbook A](AWS_ARCHITECTURE.md#runbook-a-undo-a-mistake).

**To put back the whole database,** first read
[before and after any database restore](AWS_ARCHITECTURE.md#before-and-after-any-database-restore). This
replaces the current tables, so stop the API first and check the file name twice:

```bash
docker compose stop api
docker compose run --rm backup sh -c \
  'pg_restore --schema=public --clean --if-exists --no-owner --dbname="${DIRECT_URL%%\?*}" /backups/<file>.dump'
docker compose start api
```

An error about `transaction_timeout` is harmless: databases older than PostgreSQL 17 do not know that setting.
Tables that a later migration added are not removed. Drop those by hand before you deploy that migration again.

## Keeping the server up to date

Ubuntu installs its security updates by itself. If one needs a restart, it happens at 04:00 IST and the site is
away for a minute or two. Docker is not part of that. Update it every few months, in a quiet hour:

```bash
apt-get update && apt-get install --only-upgrade docker-ce docker-ce-cli containerd.io docker-compose-plugin
```
