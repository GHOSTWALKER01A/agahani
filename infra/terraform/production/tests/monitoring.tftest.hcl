mock_provider "aws" {
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:ap-south-1:111122223333:alerts" }
  }
}

mock_provider "aws" {
  alias = "us_east_1"
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:us-east-1:111122223333:site-alerts" }
  }
}

variables {
  name                     = "agahani"
  region                   = "ap-south-1"
  alert_email              = "alerts@example.com"
  site_domain              = "example.com"
  instance_id              = "i-0123456789abcdef0"
  log_group_prefix         = "/agahani/production"
  server_metrics_namespace = "Agahani/Server"
  backup_metrics_namespace = "Agahani/Backup"
}

run "quiet_before_launch" {
  module {
    source = "../modules/monitoring"
  }

  providers = { aws = aws, aws.us_east_1 = aws.us_east_1 }

  variables {
    live = false
  }

  assert {
    condition = length(aws_route53_health_check.site) == 0 && !anytrue([
      for alarm in [
        aws_cloudwatch_metric_alarm.instance_check, aws_cloudwatch_metric_alarm.cpu_credits,
        aws_cloudwatch_metric_alarm.memory, aws_cloudwatch_metric_alarm.disk,
        aws_cloudwatch_metric_alarm.db_dump, aws_cloudwatch_metric_alarm.restore_test,
      ] : alarm.actions_enabled
    ])
    error_message = "No emails before the site is live."
  }
}

run "loud_after_launch" {
  module {
    source = "../modules/monitoring"
  }

  providers = { aws = aws, aws.us_east_1 = aws.us_east_1 }

  variables {
    live = true
  }

  assert {
    condition = alltrue([
      for alarm in [
        aws_cloudwatch_metric_alarm.instance_check, aws_cloudwatch_metric_alarm.cpu_credits,
        aws_cloudwatch_metric_alarm.memory, aws_cloudwatch_metric_alarm.disk,
        aws_cloudwatch_metric_alarm.db_dump, aws_cloudwatch_metric_alarm.restore_test,
      ] : alarm.actions_enabled && contains(alarm.alarm_actions, aws_sns_topic.alerts.arn)
    ])
    error_message = "Every alarm must send an email."
  }

  assert {
    condition = alltrue([
      for alarm in [
        aws_cloudwatch_metric_alarm.db_dump, aws_cloudwatch_metric_alarm.restore_test,
        aws_cloudwatch_metric_alarm.memory, aws_cloudwatch_metric_alarm.site_down[0],
      ] : alarm.treat_missing_data == "breaching"
    ])
    error_message = "For these, silence means that something is broken."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.restore_test.period * aws_cloudwatch_metric_alarm.restore_test.evaluation_periods <= 604800
    error_message = "CloudWatch refuses alarms that look back more than seven days."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.site_down[0].alarm_actions == toset([aws_sns_topic.site_alerts.arn])
    error_message = "An alarm can only use a topic in its own region."
  }
}
