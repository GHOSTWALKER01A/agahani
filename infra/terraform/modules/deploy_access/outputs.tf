output "role_arn" {
  value = aws_iam_role.github_production.arn
}

output "document_name" {
  value = aws_ssm_document.deploy.name
}
