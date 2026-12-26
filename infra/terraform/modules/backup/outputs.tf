# Known before the bucket exists, so the server's policy can be reviewed in the plan.
output "bucket" {
  value = "${var.name}-backups-${var.account_id}"
}

output "bucket_arn" {
  value = "arn:aws:s3:::${var.name}-backups-${var.account_id}"
}

output "copy_bucket" {
  value = var.copy_to_dr ? "${var.name}-backups-copy-${var.account_id}" : null
}
