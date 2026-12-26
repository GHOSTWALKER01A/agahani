# These tests use a pretend AWS, so they need no account and cost nothing: terraform test

mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = { account_id = "111122223333" }
  }
  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::mock-bucket" }
  }
}

variables {
  dedicated_account = false
  alert_email       = "alerts@example.com"
  github_subject    = "repo:owner@1/agahani@2"
}

run "other_projects_in_the_account_are_left_alone" {
  assert {
    condition = (
      length(aws_ebs_encryption_by_default.this) == 0 &&
      length(aws_s3_account_public_access_block.this) == 0 &&
      length(aws_ec2_instance_metadata_defaults.this) == 0 &&
      length(aws_cloudtrail.audit) == 0
    )
    error_message = "Account-wide settings need dedicated_account = true."
  }
}

run "only_main_can_push_images" {
  assert {
    condition = jsondecode(aws_iam_role.github_images.assume_role_policy).Statement[0].Condition == {
      StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:sub" = "repo:owner@1/agahani@2:ref:refs/heads/main"
      }
    }
    error_message = "Pull requests and other branches must not get this role. No wildcards."
  }

  assert {
    condition     = alltrue([for repo in aws_ecr_repository.app : repo.image_tag_mutability == "IMMUTABLE"])
    error_message = "A released version must never change."
  }
}

run "dedicated_account_gets_the_extra_protection" {
  variables {
    dedicated_account = true
  }

  assert {
    condition     = length(aws_cloudtrail.audit) == 1 && length(aws_s3_account_public_access_block.this) == 1
    error_message = "The audit trail and the public access block must be on."
  }
}
