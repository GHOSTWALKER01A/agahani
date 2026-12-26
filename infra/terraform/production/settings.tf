# Settings the release script reads. Secrets are NOT here: Terraform would copy them into its state file.
# They are in <prefix>/api/*, written by deploy/tools/put-secrets.mjs.

resource "aws_ssm_parameter" "config" {
  for_each = {
    BACKUP_BUCKET    = module.backup.bucket
    COPY_BACKUPS     = tostring(var.copy_backups_to_second_region)
    DASHBOARD_DOMAIN = var.dashboard_domain
    IMAGE_PREFIX     = local.image_prefix
    WEB_DOMAIN       = var.web_domain
  }

  name  = "${local.parameter_prefix}/config/${each.key}"
  type  = "String"
  value = each.value
}

# The server writes the commit SHA here after each successful release.
resource "aws_ssm_parameter" "current_version" {
  name  = "${local.parameter_prefix}/current-version"
  type  = "String"
  value = "none"

  lifecycle {
    ignore_changes = [value]
  }
}
