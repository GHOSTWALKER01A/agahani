# What GitHub can do in production.

mock_provider "aws" {
  mock_resource "aws_ssm_document" {
    defaults = { arn = "arn:aws:ssm:ap-south-1:111122223333:document/agahani-deploy" }
  }
}

variables {
  name            = "agahani"
  environment     = "production"
  region          = "ap-south-1"
  registry_region = "ap-south-1"
  account_id      = "111122223333"
  github_subject  = "repo:owner@1/agahani@2"
  image_prefix    = "111122223333.dkr.ecr.ap-south-1.amazonaws.com/agahani"
}

run "github_can_only_start_a_release" {
  module {
    source = "../modules/deploy_access"
  }

  assert {
    condition = jsondecode(aws_iam_role.github_production.assume_role_policy).Statement[0].Condition == {
      StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:sub" = "repo:owner@1/agahani@2:environment:production"
      }
    }
    error_message = "Only a job that passed the production approval may use this role. No wildcards."
  }

  assert {
    condition = toset(flatten([
      for s in jsondecode(aws_iam_role_policy.github_production.policy).Statement : s.Action
    ])) == toset(["ssm:SendCommand", "ec2:DescribeInstances", "ssm:GetCommandInvocation"])
    error_message = "GitHub needs no other permission in production."
  }

  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_role_policy.github_production.policy).Statement :
      s.Resource == "arn:aws:ssm:ap-south-1:111122223333:document/agahani-deploy" ||
      try(s.Condition.StringEquals["ssm:resourceTag/agahani-env"], "") == "production"
      if contains(flatten([s.Action]), "ssm:SendCommand")
    ])
    error_message = "SendCommand must be limited to one document, on servers tagged agahani-env=production."
  }
}

run "the_document_accepts_only_a_commit_sha" {
  module {
    source = "../modules/deploy_access"
  }

  assert {
    condition     = jsondecode(aws_ssm_document.deploy.content).parameters.Version.allowedPattern == "^[0-9a-f]{40}$"
    error_message = "The version is put into a shell script, so nothing but a SHA may get through."
  }

  assert {
    condition = contains(
      jsondecode(aws_ssm_document.deploy.content).mainSteps[0].inputs.runCommand,
      "image=\"111122223333.dkr.ecr.ap-south-1.amazonaws.com/agahani-api:$version\"",
    )
    error_message = "The script has to use the image registry it was given."
  }
}
