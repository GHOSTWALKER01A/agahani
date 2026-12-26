output "dns_records" {
  description = "Create these A records at your domain provider (not needed with route53_zone_id)."
  value       = { for host in local.hostnames : host => module.server.public_ip }
}

output "instance_id" {
  description = "Open a shell on the server: aws ssm start-session --target <instance_id>"
  value       = module.server.instance_id
}

output "backup_bucket" {
  value = module.backup.bucket
}

output "backup_copy_bucket" {
  value = module.backup.copy_bucket
}

output "github_production_role_arn" {
  value = module.deploy_access.role_arn
}

output "deploy_document" {
  value = module.deploy_access.document_name
}

output "log_groups" {
  value = module.monitoring.log_groups
}
