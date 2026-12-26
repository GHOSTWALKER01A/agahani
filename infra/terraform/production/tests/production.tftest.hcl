# The whole production folder with the example settings.

mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = { account_id = "111122223333" }
  }
  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::mock-bucket" }
  }
  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::111122223333:role/mock" }
  }
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:ap-south-1:111122223333:alerts" }
  }
  mock_resource "aws_ssm_document" {
    defaults = { arn = "arn:aws:ssm:ap-south-1:111122223333:document/agahani-deploy" }
  }
  mock_resource "aws_eip" {
    defaults = { public_ip = "192.0.2.10" }
  }
}

mock_provider "aws" {
  alias = "dr"
  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::mock-bucket-copy" }
  }
}

mock_provider "aws" {
  alias = "us_east_1"
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:us-east-1:111122223333:site-alerts" }
  }
}

variables {
  web_domain       = "example.com"
  dashboard_domain = "dashboard.example.com"
  alert_email      = "alerts@example.com"
}

run "example_settings_work" {
  assert {
    condition = output.dns_records == {
      "example.com"           = "192.0.2.10"
      "www.example.com"       = "192.0.2.10"
      "dashboard.example.com" = "192.0.2.10"
    }
    error_message = "All three names must point to the server."
  }

  # release.sh stops if one of these is missing.
  assert {
    condition     = toset(keys(aws_ssm_parameter.config)) == toset(["BACKUP_BUCKET", "COPY_BACKUPS", "DASHBOARD_DOMAIN", "IMAGE_PREFIX", "WEB_DOMAIN"])
    error_message = "deploy/server/release.sh expects exactly these settings."
  }

  assert {
    condition     = length(aws_route53_record.site) == 0
    error_message = "DNS records are created only with route53_zone_id."
  }
}

run "a_url_is_not_a_domain" {
  command = plan

  variables {
    web_domain = "https://example.com"
  }

  expect_failures = [var.web_domain]
}
