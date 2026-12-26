variable "dedicated_account" {
  description = <<-EOT
    Set to true only if nothing except Agahani runs in this AWS account. It then also blocks every public
    S3 bucket, encrypts new disks and requires IMDSv2 for the whole account, and records an audit trail.
  EOT
  type        = bool
}

variable "alert_email" {
  description = "Receives the budget warnings."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.alert_email))
    error_message = "alert_email must be an email address."
  }
}

variable "monthly_budget_usd" {
  description = "AWS spending that triggers a warning. Supabase is billed separately."
  type        = number
  default     = 25
}

variable "create_github_oidc_provider" {
  description = "Set to false if another project in this account already added GitHub's identity provider. An account can have only one."
  type        = bool
  default     = true
}

variable "images_to_keep" {
  description = "How many builds of each image stay in the registry. Every merge to main is one, released or not. A rollback or a rebuilt server needs its build to be still here."
  type        = number
  default     = 50
}

variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "github_subject" {
  description = <<-EOT
    How GitHub names this repository in its identity token. Repositories created after 15 July 2026 have
    the owner ID and the repository ID in it. They come from: gh api repos/OWNER/REPO --jq '.owner.id, .id'
  EOT
  type        = string
  default     = "repo:GHOSTWALKER01A@183542906/agahani@1473018691"
}
