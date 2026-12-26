# Things that exist once per AWS account: GitHub's access, the image registry, the audit trail and the budget.

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project   = "agahani"
      ManagedBy = "terraform"
    }
  }
}

data "aws_caller_identity" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  apps       = toset(["api", "dashboard", "web"])
}

# Account-wide safety settings. They affect every project in the account, so they are on only
# when nothing else runs in it.
resource "aws_ebs_encryption_by_default" "this" {
  count   = var.dedicated_account ? 1 : 0
  enabled = true
}

resource "aws_s3_account_public_access_block" "this" {
  count                   = var.dedicated_account ? 1 : 0
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_ec2_instance_metadata_defaults" "this" {
  count                       = var.dedicated_account ? 1 : 0
  http_tokens                 = "required"
  http_put_response_hop_limit = 1
}

resource "aws_budgets_budget" "monthly" {
  name         = "agahani-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    notification_type          = "ACTUAL"
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    subscriber_email_addresses = [var.alert_email]
  }

  notification {
    notification_type          = "FORECASTED"
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    subscriber_email_addresses = [var.alert_email]
  }
}
