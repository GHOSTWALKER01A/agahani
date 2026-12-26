resource "aws_iam_role" "server" {
  name        = "${var.name}-server"
  description = "What the Agahani server may do in AWS"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

resource "aws_iam_instance_profile" "server" {
  name = "${var.name}-server"
  role = aws_iam_role.server.name
}

# Lets Systems Manager reach the server, so no SSH port is needed.
resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.server.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

locals {
  parameters_arn = "arn:aws:ssm:${var.region}:${var.account_id}:parameter${var.parameter_prefix}"
  log_groups_arn = "arn:aws:logs:${var.region}:${var.account_id}:log-group:${var.log_group_prefix}/*"
}

resource "aws_iam_role_policy" "server" {
  name = "agahani-server"
  role = aws_iam_role.server.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "SignInToRegistry"
        Effect   = "Allow"
        Action   = "ecr:GetAuthorizationToken"
        Resource = "*"
      },
      {
        Sid    = "PullImages"
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:GetDownloadUrlForLayer",
        ]
        Resource = var.ecr_repository_arns
      },
      {
        Sid    = "ReadSettings"
        Effect = "Allow"
        Action = [
          "ssm:GetParameter",
          "ssm:GetParameters",
          "ssm:GetParametersByPath",
        ]
        Resource = "${local.parameters_arn}/*"
      },
      {
        # AmazonSSMManagedInstanceCore allows reading every parameter in the account. Take that back.
        Sid    = "NoOtherParameters"
        Effect = "Deny"
        Action = [
          "ssm:GetParameter",
          "ssm:GetParameters",
          "ssm:GetParametersByPath",
          "ssm:GetParameterHistory",
        ]
        NotResource = "${local.parameters_arn}/*"
      },
      {
        Sid      = "RecordLiveVersion"
        Effect   = "Allow"
        Action   = "ssm:PutParameter"
        Resource = "${local.parameters_arn}/current-version"
      },
      {
        # The bucket's own policy allows only new names, so this cannot replace a dump.
        Sid      = "AddAndReadBackups"
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:GetObject"]
        Resource = ["${var.backup_bucket_arn}/hourly/*", "${var.backup_bucket_arn}/daily/*"]
      },
      {
        Sid      = "ListBackups"
        Effect   = "Allow"
        Action   = "s3:ListBucket"
        Resource = var.backup_bucket_arn
      },
      {
        # Someone who takes over the server must not be able to destroy the backups,
        # even if a wider policy is attached to this role later.
        Sid    = "NeverRemoveBackups"
        Effect = "Deny"
        Action = [
          "s3:BypassGovernanceRetention",
          "s3:DeleteBucket",
          "s3:DeleteBucketPolicy",
          "s3:DeleteObject",
          "s3:DeleteObjectVersion",
          "s3:PutBucketObjectLockConfiguration",
          "s3:PutBucketPolicy",
          "s3:PutBucketVersioning",
          "s3:PutLifecycleConfiguration",
          "s3:PutObjectLegalHold",
          "s3:PutObjectRetention",
          "s3:PutReplicationConfiguration",
        ]
        Resource = [var.backup_bucket_arn, "${var.backup_bucket_arn}/*"]
      },
      {
        Sid       = "SendMetrics"
        Effect    = "Allow"
        Action    = "cloudwatch:PutMetricData"
        Resource  = "*"
        Condition = { StringEquals = { "cloudwatch:namespace" = var.metric_namespaces } }
      },
      {
        Sid    = "SendLogs"
        Effect = "Allow"
        Action = [
          "logs:CreateLogStream",
          "logs:DescribeLogStreams",
          "logs:PutLogEvents",
        ]
        Resource = [local.log_groups_arn, "${local.log_groups_arn}:log-stream:*"]
      },
      {
        Sid      = "FindLogGroups"
        Effect   = "Allow"
        Action   = "logs:DescribeLogGroups"
        Resource = "*"
      },
    ]
  })
}
