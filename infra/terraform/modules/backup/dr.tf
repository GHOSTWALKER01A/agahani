# The copy in the second region. Deleting a dump in the first region does not delete it here.

resource "aws_s3_bucket" "dr" {
  count    = var.copy_to_dr ? 1 : 0
  provider = aws.dr

  bucket              = "${var.name}-backups-copy-${var.account_id}"
  object_lock_enabled = true

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_versioning" "dr" {
  count    = var.copy_to_dr ? 1 : 0
  provider = aws.dr
  bucket   = aws_s3_bucket.dr[0].id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_object_lock_configuration" "dr" {
  count    = var.copy_to_dr ? 1 : 0
  provider = aws.dr
  bucket   = aws_s3_bucket.dr[0].id

  rule {
    default_retention {
      mode = "GOVERNANCE"
      days = var.lock_days
    }
  }

  depends_on = [aws_s3_bucket_versioning.dr]
}

resource "aws_s3_bucket_server_side_encryption_configuration" "dr" {
  count    = var.copy_to_dr ? 1 : 0
  provider = aws.dr
  bucket   = aws_s3_bucket.dr[0].id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "dr" {
  count                   = var.copy_to_dr ? 1 : 0
  provider                = aws.dr
  bucket                  = aws_s3_bucket.dr[0].id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "dr" {
  count      = var.copy_to_dr ? 1 : 0
  provider   = aws.dr
  bucket     = aws_s3_bucket.dr[0].id
  policy     = jsonencode({ Version = "2012-10-17", Statement = [local.tls_only["dr"]] })
  depends_on = [aws_s3_bucket_public_access_block.dr]
}

resource "aws_s3_bucket_lifecycle_configuration" "dr" {
  count    = var.copy_to_dr ? 1 : 0
  provider = aws.dr
  bucket   = aws_s3_bucket.dr[0].id

  dynamic "rule" {
    for_each = local.lifecycle_rules
    content {
      id     = "expire-${rule.key}"
      status = "Enabled"

      filter {
        prefix = "${rule.key}/"
      }

      expiration {
        days = rule.value
      }

      noncurrent_version_expiration {
        noncurrent_days = 1
      }

      abort_incomplete_multipart_upload {
        days_after_initiation = 1
      }
    }
  }

  depends_on = [aws_s3_bucket_versioning.dr]
}

resource "aws_iam_role" "replication" {
  count       = var.copy_to_dr ? 1 : 0
  name        = "${var.name}-backup-copy"
  description = "S3 copies database dumps to the second region"

  # As in the S3 guide, which has no aws:SourceArn or aws:SourceAccount condition here.
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "s3.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "replication" {
  count = var.copy_to_dr ? 1 : 0
  name  = "copy-dumps"
  role  = aws_iam_role.replication[0].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "ReadBucketSettings"
        Effect   = "Allow"
        Action   = ["s3:GetReplicationConfiguration", "s3:ListBucket"]
        Resource = aws_s3_bucket.main.arn
      },
      {
        Sid    = "ReadDumps"
        Effect = "Allow"
        Action = [
          "s3:GetObjectLegalHold",
          "s3:GetObjectRetention",
          "s3:GetObjectVersionAcl",
          "s3:GetObjectVersionForReplication",
          "s3:GetObjectVersionTagging",
        ]
        Resource = "${aws_s3_bucket.main.arn}/*"
      },
      {
        # The last two carry the lock over. S3 names both as reasons for a failed copy.
        Sid    = "WriteCopies"
        Effect = "Allow"
        Action = [
          "s3:ReplicateObject",
          "s3:ReplicateTags",
          "s3:PutObjectLegalHold",
          "s3:PutObjectRetention",
        ]
        Resource = "${aws_s3_bucket.dr[0].arn}/*"
      },
    ]
  })
}

resource "aws_s3_bucket_replication_configuration" "to_dr" {
  count  = var.copy_to_dr ? 1 : 0
  bucket = aws_s3_bucket.main.id
  role   = aws_iam_role.replication[0].arn

  rule {
    id     = "copy-dumps"
    status = "Enabled"
    filter {}

    delete_marker_replication {
      status = "Disabled"
    }

    destination {
      bucket        = aws_s3_bucket.dr[0].arn
      storage_class = "STANDARD"
    }
  }

  depends_on = [
    aws_iam_role_policy.replication,
    aws_s3_bucket_object_lock_configuration.main,
    aws_s3_bucket_object_lock_configuration.dr,
    aws_s3_bucket_versioning.main,
    aws_s3_bucket_versioning.dr,
  ]
}
