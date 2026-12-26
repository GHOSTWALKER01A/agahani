# Terraform for Agahani

Everything Agahani uses in AWS is described here. [docs/AWS_ARCHITECTURE.md](../../docs/AWS_ARCHITECTURE.md)
explains the design and [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md) is the full setup, step by step.

| Folder | What it creates | When you run it |
|---|---|---|
| `bootstrap/` | The S3 bucket that stores Terraform's state | Once |
| `global/` | Image registry, GitHub's access, budget; optional account-wide protection | Once, then rarely |
| `production/` | Network, server, backups, alarms, deploy command | When the infrastructure changes |
| `modules/` | The parts that `production/` is built from | Never directly |

GitHub Actions never runs `terraform apply`. It checks and tests these files; a person applies them.

## Before you start

- [Terraform 1.11 or newer](https://developer.hashicorp.com/terraform/install) and the
  [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), signed in as an
  administrator. Check the account with `aws sts get-caller-identity`.
- The second backup region turned on. It takes a few minutes and costs nothing by itself:
  `aws account enable-region --region-name ap-south-2`

## First install

```bash
cd infra/terraform/bootstrap
terraform init && terraform apply
cp ../backend.hcl.example ../backend.hcl          # put the bucket name from the output in it
mv backend.tf.example backend.tf                  # commit this file
terraform init -backend-config=../backend.hcl -migrate-state

cd ../global
cp terraform.tfvars.example terraform.tfvars      # fill it in
terraform init -backend-config=../backend.hcl && terraform apply

cd ../production
cp terraform.tfvars.example terraform.tfvars      # fill it in, keep live = false
terraform init -backend-config=../backend.hcl && terraform apply
```

`backend.hcl` and `terraform.tfvars` stay on your computer. Keep a copy in your password manager: they hold
no secrets, but you need the same values next time.

**If another project uses this AWS account:** in `global/terraform.tfvars`, set `dedicated_account = false`.
Also set `create_github_oidc_provider = false` if this prints an address with
`token.actions.githubusercontent.com`:

```bash
aws iam list-open-id-connect-providers
```

## Changing something

```bash
terraform plan -out tfplan      # read it: does it change only what you expect?
terraform apply tfplan
```

Stop if the plan wants to **replace** `aws_instance.this` or `aws_eip.this` and you did not ask for it.
Replacing the server takes the site down for about 15 minutes, and a new address means changing DNS.

| To do this | Change |
|---|---|
| More memory | `instance_type = "t3a.medium"`. The server restarts, about 2 minutes. |
| New Ubuntu, or a new first-boot script | Set `termination_protection = false` and apply. Then `terraform apply -replace=module.server.aws_instance.this`, set it back to `true`, and release again. |
| Start alarm emails | `live = true` |
| Work on the site without alarm emails | `live = false`, and back afterwards |

## Checking

```bash
terraform fmt -check -recursive ..      # in any folder
terraform validate -no-tests             # without -no-tests it fails on the tests' pretend providers
terraform test                          # uses a pretend AWS: no account, no cost
```

CI runs these and a Trivy scan. Findings that are accepted on purpose are in `.trivyignore.yaml`, with reasons.

`validate-policies.mjs` asks AWS itself to check the permission policies. CI cannot do that without an
account, so run it before the first apply and after every policy change. The commands are at the top of the file.

## Rules

- No secrets in Terraform. It copies every value into its state file. Secrets go into Parameter Store with
  `deploy/tools/put-secrets.mjs`.
- No account numbers, addresses or instance IDs in committed files. This repository is public.
- The buckets for state, audit and backups have `prevent_destroy`, so `terraform destroy` stops at them. That is
  intended.
