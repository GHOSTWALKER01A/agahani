# Checks the website from outside AWS's Mumbai region. The path goes through Caddy, the website, the API
# and the database. Route 53 reports only to us-east-1, so the alarm and its topic have to be there.

resource "aws_route53_health_check" "site" {
  count = var.live ? 1 : 0

  type              = "HTTPS"
  fqdn              = var.site_domain
  port              = 443
  resource_path     = "/backend/health/ready"
  enable_sni        = true
  request_interval  = 30
  failure_threshold = 3
  tags              = { Name = "${var.name}-site" }
}

#trivy:ignore:AVD-AWS-0095 see the note at the top of main.tf
resource "aws_sns_topic" "site_alerts" {
  provider = aws.us_east_1
  name     = "${var.name}-site-alerts"
}

resource "aws_sns_topic_subscription" "site_alerts" {
  provider  = aws.us_east_1
  topic_arn = aws_sns_topic.site_alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "site_down" {
  count    = var.live ? 1 : 0
  provider = aws.us_east_1

  alarm_name          = "${var.name}-site-down"
  alarm_description   = "https://${var.site_domain} does not answer from outside."
  namespace           = "AWS/Route53"
  metric_name         = "HealthCheckStatus"
  dimensions          = { HealthCheckId = aws_route53_health_check.site[0].id }
  statistic           = "Minimum"
  comparison_operator = "LessThanThreshold"
  threshold           = 1
  period              = 60
  evaluation_periods  = 2
  treat_missing_data  = "breaching"
  alarm_actions       = [aws_sns_topic.site_alerts.arn]
  ok_actions          = [aws_sns_topic.site_alerts.arn]
}
