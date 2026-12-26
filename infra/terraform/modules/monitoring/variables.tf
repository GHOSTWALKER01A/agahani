variable "name" {
  type = string
}

variable "region" {
  type = string
}

variable "live" {
  description = "Check the public site and send alarm emails."
  type        = bool
}

variable "alert_email" {
  type = string
}

variable "site_domain" {
  type = string
}

variable "instance_id" {
  type = string
}

variable "log_group_prefix" {
  type = string
}

variable "server_metrics_namespace" {
  type = string
}

variable "backup_metrics_namespace" {
  type = string
}
