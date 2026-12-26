# Who can reach the server, and what the server can reach.
# These tests use a pretend AWS, so they need no account and cost nothing: terraform test

mock_provider "aws" {}

run "only_web_ports_are_open" {
  module {
    source = "../modules/network"
  }

  variables {
    name              = "agahani"
    availability_zone = "ap-south-1a"
  }

  assert {
    condition     = toset(output.open_ports) == toset(["tcp/80", "tcp/443", "udp/443"])
    error_message = "Only 80 and 443 may be open. Administrators use Systems Manager, not SSH."
  }

  assert {
    condition     = aws_subnet.public.map_public_ip_on_launch != true
    error_message = "Only the server's own Elastic IP should be public."
  }
}

variables {
  name                   = "agahani"
  environment            = "production"
  region                 = "ap-south-1"
  account_id             = "111122223333"
  instance_type          = "t3a.small"
  disk_size_gib          = 30
  termination_protection = true
  subnet_id              = "subnet-1"
  security_group_id      = "sg-1"
  bootstrap_script       = "#!/bin/bash"
  parameter_prefix       = "/agahani/production"
  log_group_prefix       = "/agahani/production"
  metric_namespaces      = ["Agahani/Server", "Agahani/Backup"]
  ecr_repository_arns    = ["arn:aws:ecr:ap-south-1:111122223333:repository/agahani-api"]
  backup_bucket_arn      = "arn:aws:s3:::backups"
}

run "server_is_hardened" {
  module {
    source = "../modules/server"
  }

  assert {
    condition = (
      aws_instance.this.metadata_options[0].http_tokens == "required" &&
      aws_instance.this.metadata_options[0].http_put_response_hop_limit == 1
    )
    error_message = "Containers must not be able to read the server's AWS credentials."
  }

  assert {
    condition     = aws_instance.this.root_block_device[0].encrypted
    error_message = "The disk must be encrypted."
  }

  assert {
    condition     = aws_instance.this.credit_specification[0].cpu_credits == "unlimited"
    error_message = "A new server has no CPU credits, so with \"standard\" its first release would run at 20% speed."
  }

  assert {
    condition     = aws_instance.this.tags["agahani-env"] == "production"
    error_message = "The pipeline finds the server by this tag."
  }
}

run "server_role_is_limited" {
  module {
    source = "../modules/server"
  }

  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_role_policy.server.policy).Statement :
      !contains(flatten([s.Action]), "*") && !anytrue([for a in flatten([s.Action]) : endswith(a, ":*")])
      if s.Effect == "Allow"
    ])
    error_message = "No wildcard actions."
  }

  assert {
    condition = anytrue([
      for s in jsondecode(aws_iam_role_policy.server.policy).Statement :
      s.Effect == "Deny" && try(s.NotResource, "") == "arn:aws:ssm:ap-south-1:111122223333:parameter/agahani/production/*" &&
      contains(s.Action, "ssm:GetParameter") && contains(s.Action, "ssm:GetParametersByPath")
    ])
    error_message = "The AWS-managed policy lets the server read every parameter in the account, unless this Deny exists."
  }

  assert {
    condition = anytrue([
      for s in jsondecode(aws_iam_role_policy.server.policy).Statement :
      s.Effect == "Deny" && contains(flatten([s.Action]), "s3:DeleteObjectVersion") &&
      contains(flatten([s.Action]), "s3:BypassGovernanceRetention")
    ])
    error_message = "The server must not be able to delete backups."
  }

  assert {
    condition = [
      for s in jsondecode(aws_iam_role_policy.server.policy).Statement : s.Resource
      if s.Effect == "Allow" && contains(flatten([s.Action]), "ssm:PutParameter")
    ] == ["arn:aws:ssm:ap-south-1:111122223333:parameter/agahani/production/current-version"]
    error_message = "The server may change only the current-version parameter."
  }
}

run "arm_servers_are_refused" {
  command = plan

  module {
    source = "../modules/server"
  }

  variables {
    instance_type = "t4g.small"
  }

  expect_failures = [var.instance_type]
}
