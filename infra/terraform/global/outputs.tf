output "image_prefix" {
  description = "Images are <prefix>-api, <prefix>-dashboard and <prefix>-web."
  value       = "${local.account_id}.dkr.ecr.${var.region}.amazonaws.com/agahani"
}

output "github_images_role_arn" {
  value = aws_iam_role.github_images.arn
}
