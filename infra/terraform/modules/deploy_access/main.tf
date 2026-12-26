# The only thing GitHub can do in production: run one fixed script, with a commit SHA, on the server.

resource "aws_ssm_document" "deploy" {
  name            = "${var.name}-deploy"
  document_type   = "Command"
  document_format = "JSON"
  target_type     = "/AWS::EC2::Instance"

  content = jsonencode({
    schemaVersion = "2.2"
    description   = "Release one version of Agahani"
    parameters = {
      Version = {
        type           = "String"
        description    = "Commit SHA of the images to release"
        allowedPattern = "^[0-9a-f]{40}$"
      }
    }
    mainSteps = [{
      action = "aws:runShellScript"
      name   = "release"
      inputs = {
        timeoutSeconds = tostring(var.timeout_seconds)
        runCommand = split("\n", templatefile("${path.module}/deploy.sh.tftpl", {
          region          = var.region
          registry_region = var.registry_region
          registry        = split("/", var.image_prefix)[0]
          image_prefix    = var.image_prefix
        }))
      }
    }]
  })
}

resource "aws_iam_role" "github_production" {
  name                 = "${var.name}-github-production"
  description          = "GitHub Actions after approval: start a release"
  max_session_duration = 3600

  # GitHub adds "environment:production" only to a job that passed that environment's approval.
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = "arn:aws:iam::${var.account_id}:oidc-provider/token.actions.githubusercontent.com" }
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "${var.github_subject}:environment:${var.environment}"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "github_production" {
  name = "start-a-release"
  role = aws_iam_role.github_production.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "RunOnlyTheDeployDocument"
        Effect   = "Allow"
        Action   = "ssm:SendCommand"
        Resource = aws_ssm_document.deploy.arn
      },
      {
        Sid       = "OnlyOnTheAgahaniServer"
        Effect    = "Allow"
        Action    = "ssm:SendCommand"
        Resource  = "arn:aws:ec2:${var.region}:${var.account_id}:instance/*"
        Condition = { StringEquals = { "ssm:resourceTag/agahani-env" = var.environment } }
      },
      {
        # AWS does not support limiting these two to one server.
        Sid      = "FindTheServerAndReadTheResult"
        Effect   = "Allow"
        Action   = ["ec2:DescribeInstances", "ssm:GetCommandInvocation"]
        Resource = "*"
      },
    ]
  })
}
