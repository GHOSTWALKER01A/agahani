# Database dumps, locked for a week, with a copy in a second region.
#   hourly/<time>.dump   one an hour
#   daily/<date>.dump    the first one of each day

locals {
  # The two buckets have the same settings.
  buckets = merge(
    { main = aws_s3_bucket.main },
    var.copy_to_dr ? { dr = aws_s3_bucket.dr[0] } : {},
  )

  lifecycle_rules = {
    hourly = var.keep_hourly_days
    daily  = var.keep_daily_days
  }

  tls_only = {
    for key, bucket in local.buckets : key => {
      Sid       = "TlsOnly"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [bucket.arn, "${bucket.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }
  }
}

resource "aws_s3_bucket" "main" {
  bucket              = "${var.name}-backups-${var.account_id}"
  object_lock_enabled = true

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_versioning" "main" {
  bucket = aws_s3_bucket.main.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Governance: only someone with s3:BypassGovernanceRetention can delete a dump early.
resource "aws_s3_bucket_object_lock_configuration" "main" {
  bucket = aws_s3_bucket.main.id

  rule {
    default_retention {
      mode = "GOVERNANCE"
      days = var.lock_days
    }
  }

  depends_on = [aws_s3_bucket_versioning.main]
}

resource "aws_s3_bucket_server_side_encryption_configuration" "main" {
  bucket = aws_s3_bucket.main.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "main" {
  bucket                  = aws_s3_bucket.main.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "main" {
  bucket = aws_s3_bucket.main.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      local.tls_only["main"],
      {
        # The lock keeps an overwritten dump only until it ends. Then the good version would expire and the bad
        # one would stay. So nobody may upload to a name that is taken: S3 checks that only with this header.
        Sid       = "NewNamesOnly"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:PutObject"
        Resource  = [for folder in keys(local.lifecycle_rules) : "${aws_s3_bucket.main.arn}/${folder}/*"]
        Condition = { Null = { "s3:if-none-match" = "true" } }
      },
    ]
  })
  depends_on = [aws_s3_bucket_public_access_block.main]
}

resource "aws_s3_bucket_lifecycle_configuration" "main" {
  bucket = aws_s3_bucket.main.id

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

      # In a versioned bucket, "expired" only hides an object. This removes it.
      noncurrent_version_expiration {
        noncurrent_days = 1
      }

      abort_incomplete_multipart_upload {
        days_after_initiation = 1
      }
    }
  }

  depends_on = [aws_s3_bucket_versioning.main]
}
