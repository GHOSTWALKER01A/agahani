# Alarms and logs. Emails start when var.live is true, so the first install does not send false alarms.
#
# The topics are not encrypted: CloudWatch cannot publish to one that uses the AWS-managed key, and
# alarm texts hold no personal data.

locals {
  notify = [aws_sns_topic.alerts.arn]
  server = { InstanceId = var.instance_id }
}

#trivy:ignore:AVD-AWS-0095 see the note at the top
resource "aws_sns_topic" "alerts" {
  name = "${var.name}-alerts"
}

resource "aws_sns_topic_subscription" "alerts" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# ---------- Logs ----------

locals {
  log_groups = {
    deploy     = 90 # what each release printed
    backup     = 14
    containers = 14 # can hold personal data, so not kept for long
  }
}

resource "aws_cloudwatch_log_group" "this" {
  for_each          = local.log_groups
  name              = "${var.log_group_prefix}/${each.key}"
  retention_in_days = each.value
}

# ---------- Server ----------

# If the hardware fails, AWS moves the server by itself (auto_recovery in the server module).
# This one is for a frozen operating system.
resource "aws_cloudwatch_metric_alarm" "instance_check" {
  alarm_name          = "${var.name}-server-frozen"
  alarm_description   = "The operating system stopped responding. AWS restarts the server now."
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed_Instance"
  dimensions          = local.server
  statistic           = "Maximum"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  period              = 60
  evaluation_periods  = 3
  actions_enabled     = var.live
  alarm_actions       = concat(["arn:aws:automate:${var.region}:ec2:reboot"], local.notify)
  ok_actions          = local.notify
}

resource "aws_cloudwatch_metric_alarm" "cpu_credits" {
  alarm_name          = "${var.name}-cpu-credits-low"
  alarm_description   = "The server has almost used up its free CPU time. After some hours of this, AWS charges extra. Find the cause, or use a larger instance type. Expected for a few hours after a new server is created."
  namespace           = "AWS/EC2"
  metric_name         = "CPUCreditBalance"
  dimensions          = local.server
  statistic           = "Average"
  comparison_operator = "LessThanThreshold"
  threshold           = 50
  period              = 300
  evaluation_periods  = 6
  treat_missing_data  = "notBreaching" # other instance families have no credits
  actions_enabled     = var.live
  alarm_actions       = local.notify
  ok_actions          = local.notify
}

# mem_used_percent and disk_used_percent come from the CloudWatch agent (deploy/server/cloudwatch-agent.json).
resource "aws_cloudwatch_metric_alarm" "memory" {
  alarm_name          = "${var.name}-memory-high"
  alarm_description   = "Memory above 90% for 15 minutes, or the CloudWatch agent stopped sending."
  namespace           = var.server_metrics_namespace
  metric_name         = "mem_used_percent"
  dimensions          = local.server
  statistic           = "Average"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 90
  period              = 300
  evaluation_periods  = 3
  treat_missing_data  = "breaching"
  actions_enabled     = var.live
  alarm_actions       = local.notify
  ok_actions          = local.notify
}

resource "aws_cloudwatch_metric_alarm" "disk" {
  alarm_name          = "${var.name}-disk-filling-up"
  alarm_description   = "The disk is more than 80% full."
  namespace           = var.server_metrics_namespace
  metric_name         = "disk_used_percent"
  dimensions          = merge(local.server, { path = "/", fstype = "ext4" })
  statistic           = "Maximum"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 80
  period              = 300
  evaluation_periods  = 3
  actions_enabled     = var.live
  alarm_actions       = local.notify
  ok_actions          = local.notify
}

# ---------- Backups ----------

# The server reports only successes, so silence means failure, whatever the reason.
resource "aws_cloudwatch_metric_alarm" "db_dump" {
  alarm_name          = "${var.name}-no-database-dump"
  alarm_description   = "No database dump has reached S3 for two hours."
  namespace           = var.backup_metrics_namespace
  metric_name         = "DbDumpOk"
  statistic           = "Sum"
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  period              = 3600
  evaluation_periods  = 2
  treat_missing_data  = "breaching"
  actions_enabled     = var.live
  alarm_actions       = local.notify
  ok_actions          = local.notify
}

resource "aws_cloudwatch_metric_alarm" "restore_test" {
  alarm_name          = "${var.name}-restore-test-failing"
  alarm_description   = "No dump has passed the daily restore test for 26 hours: it could not be restored, or was not copied to the second region. The reason is in the backup log group."
  namespace           = var.backup_metrics_namespace
  metric_name         = "RestoreTestOk"
  statistic           = "Sum"
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  period              = 3600
  evaluation_periods  = 26
  treat_missing_data  = "breaching"
  actions_enabled     = var.live
  alarm_actions       = local.notify
  ok_actions          = local.notify
}
