output "state_bucket" {
  description = "Put this in infra/terraform/backend.hcl."
  value       = aws_s3_bucket.state.bucket
}
