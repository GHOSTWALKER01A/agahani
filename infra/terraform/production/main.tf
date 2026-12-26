# Everything production needs: the network, the server, the backups, the alarms and GitHub's way in.

data "aws_caller_identity" "current" {}

locals {
  environment = "production"
  account_id  = data.aws_caller_identity.current.account_id

  parameter_prefix = "/agahani/${local.environment}"
  log_group_prefix = "/agahani/${local.environment}"

  registry     = "${local.account_id}.dkr.ecr.${var.registry_region}.amazonaws.com"
  image_prefix = "${local.registry}/agahani"

  # The scripts in deploy/server use these names too.
  server_metrics = "Agahani/Server"
  backup_metrics = "Agahani/Backup"
}

module "network" {
  source = "../modules/network"

  name              = var.name
  availability_zone = "${var.region}${var.availability_zone_letter}"
}

module "backup" {
  source    = "../modules/backup"
  providers = { aws = aws, aws.dr = aws.dr }

  name       = var.name
  account_id = local.account_id
  copy_to_dr = var.copy_backups_to_second_region
}

module "server" {
  source = "../modules/server"

  name                   = var.name
  environment            = local.environment
  region                 = var.region
  account_id             = local.account_id
  instance_type          = var.instance_type
  disk_size_gib          = var.disk_size_gib
  termination_protection = var.termination_protection
  subnet_id              = module.network.subnet_id
  security_group_id      = module.network.security_group_id
  bootstrap_script       = file("${path.module}/../../../deploy/host-bootstrap.sh")
  parameter_prefix       = local.parameter_prefix
  log_group_prefix       = local.log_group_prefix
  metric_namespaces      = [local.server_metrics, local.backup_metrics]
  backup_bucket_arn      = module.backup.bucket_arn
  ecr_repository_arns = [
    for app in ["api", "dashboard", "web"] :
    "arn:aws:ecr:${var.registry_region}:${local.account_id}:repository/agahani-${app}"
  ]
}

module "monitoring" {
  source    = "../modules/monitoring"
  providers = { aws = aws, aws.us_east_1 = aws.us_east_1 }

  name                     = var.name
  region                   = var.region
  live                     = var.live
  alert_email              = var.alert_email
  site_domain              = var.web_domain
  instance_id              = module.server.instance_id
  log_group_prefix         = local.log_group_prefix
  server_metrics_namespace = local.server_metrics
  backup_metrics_namespace = local.backup_metrics
}

module "deploy_access" {
  source = "../modules/deploy_access"

  name            = var.name
  environment     = local.environment
  region          = var.region
  registry_region = var.registry_region
  account_id      = local.account_id
  github_subject  = var.github_subject
  image_prefix    = local.image_prefix
}
