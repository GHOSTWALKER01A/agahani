variable "name" {
  type = string
}

variable "environment" {
  type = string
}

variable "region" {
  type = string
}

variable "account_id" {
  type = string
}

variable "instance_type" {
  type = string

  validation {
    # t4g, m7g, c8gd and similar are ARM. The images are built for x86.
    condition     = !can(regex("^[a-z]+[0-9]+g", var.instance_type))
    error_message = "ARM (Graviton) types cannot run the images, which are built for x86. Use t3a, t3, m7a or similar."
  }
}

variable "disk_size_gib" {
  type = number

  validation {
    condition     = var.disk_size_gib >= 20
    error_message = "Three versions of the images, 2 GB of swap and the pre-release dumps need at least 20 GiB."
  }
}

variable "termination_protection" {
  type = bool
}

variable "subnet_id" {
  type = string
}

variable "security_group_id" {
  type = string
}

variable "bootstrap_script" {
  description = "Runs once, on the first boot."
  type        = string

  validation {
    # AWS allows 16 KB of user data, counted before base64.
    condition     = length(base64gzip(var.bootstrap_script)) * 3 / 4 < 16384
    error_message = "The bootstrap script is too large, even compressed."
  }
}

variable "parameter_prefix" {
  description = "Parameter Store path the server may read, for example /agahani/production."
  type        = string
}

variable "log_group_prefix" {
  type = string
}

variable "metric_namespaces" {
  type = list(string)
}

variable "ecr_repository_arns" {
  type = list(string)
}

variable "backup_bucket_arn" {
  type = string
}
