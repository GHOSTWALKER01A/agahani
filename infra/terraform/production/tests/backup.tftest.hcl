mock_provider "aws" {
  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::mock-bucket" }
  }
  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::111122223333:role/mock" }
  }
}

mock_provider "aws" {
  alias = "dr"
  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::mock-bucket-copy" }
  }
}

variables {
  name       = "agahani"
  account_id = "111122223333"
  copy_to_dr = true
}

run "dumps_are_locked_and_copied" {
  module {
    source = "../modules/backup"
  }

  providers = { aws = aws, aws.dr = aws.dr }

  assert {
    condition = alltrue([
      for lock in [aws_s3_bucket_object_lock_configuration.main, aws_s3_bucket_object_lock_configuration.dr[0]] :
      lock.rule[0].default_retention[0].days == 7
    ])
    error_message = "Both buckets must lock new dumps for a week."
  }

  assert {
    condition     = one(aws_s3_bucket_replication_configuration.to_dr[0].rule).destination[0].bucket == aws_s3_bucket.dr[0].arn
    error_message = "Dumps must be copied to the second bucket."
  }

  assert {
    condition     = one(one(aws_s3_bucket_replication_configuration.to_dr[0].rule).delete_marker_replication).status == "Disabled"
    error_message = "A deletion in the first region must not reach the copy."
  }

  assert {
    condition = anytrue([
      for s in jsondecode(aws_s3_bucket_policy.main.policy).Statement :
      s.Effect == "Deny" && s.Principal == "*" && s.Action == "s3:PutObject" &&
      toset(s.Resource) == toset(["arn:aws:s3:::mock-bucket/hourly/*", "arn:aws:s3:::mock-bucket/daily/*"]) &&
      s.Condition == { Null = { "s3:if-none-match" = "true" } }
    ])
    error_message = "Nobody may replace a dump, or the good one expires when its lock ends."
  }

  assert {
    condition = alltrue([
      for policy in [aws_s3_bucket_policy.main.policy, aws_s3_bucket_policy.dr[0].policy] :
      contains([for s in jsondecode(policy).Statement : s.Sid], "TlsOnly")
    ])
    error_message = "Both buckets must refuse unencrypted connections."
  }

  assert {
    condition     = aws_s3_bucket.main.bucket == output.bucket && "arn:aws:s3:::${aws_s3_bucket.main.bucket}" == output.bucket_arn
    error_message = "The outputs are built by hand and must match the real bucket."
  }
}

run "the_copy_can_be_turned_off" {
  module {
    source = "../modules/backup"
  }

  providers = { aws = aws, aws.dr = aws.dr }

  variables {
    copy_to_dr = false
  }

  # Buckets have prevent_destroy, so this run plans from nothing instead of from the run above.
  state_key = "without_copy"

  assert {
    condition     = length(aws_s3_bucket.dr) == 0 && length(aws_iam_role.replication) == 0 && output.copy_bucket == null
    error_message = "Nothing may be created in the second region."
  }
}

run "dumps_cannot_expire_while_locked" {
  command = plan

  module {
    source = "../modules/backup"
  }

  providers = { aws = aws, aws.dr = aws.dr }

  variables {
    keep_hourly_days = 7
  }

  expect_failures = [var.keep_hourly_days]
}
