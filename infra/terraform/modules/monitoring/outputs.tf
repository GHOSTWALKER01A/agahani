output "log_groups" {
  value = [for group in aws_cloudwatch_log_group.this : group.name]
}
