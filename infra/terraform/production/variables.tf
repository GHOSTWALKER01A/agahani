# ---------- You have to set these ----------

variable "web_domain" {
  description = "The public website, for example agahani.in. www.<web_domain> redirects to it."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.web_domain))
    error_message = "Give only the domain name, without https:// and without a slash."
  }
}

variable "dashboard_domain" {
  description = "The dashboard, for example dashboard.agahani.in."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.dashboard_domain))
    error_message = "Give only the domain name, without https:// and without a slash."
  }
}

variable "alert_email" {
  description = "Receives alarms. AWS sends two confirmation emails first; click the link in both."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.alert_email))
    error_message = "alert_email must be an email address."
  }
}

# ---------- Switches ----------

variable "live" {
  description = "Set to true once the site is public. Turns on the outside check and the alarm emails."
  type        = bool
  default     = false
}

variable "copy_backups_to_second_region" {
  description = "Also keep every database dump in dr_region."
  type        = bool
  default     = true
}

variable "termination_protection" {
  description = "Set to false, and apply, just before you replace or delete the server on purpose."
  type        = bool
  default     = true
}

variable "route53_zone_id" {
  description = "Hosted zone of the domain. Leave empty if the domain is not in Route 53."
  type        = string
  default     = null
}

# ---------- Size and place ----------

variable "instance_type" {
  description = "t3a.small has 2 GB of memory. The next step up is t3a.medium with 4 GB."
  type        = string
  default     = "t3a.small"
}

variable "disk_size_gib" {
  type    = number
  default = 30
}

variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "availability_zone_letter" {
  description = "Change it if AWS has no capacity for the instance type in this zone."
  type        = string
  default     = "a"
}

variable "dr_region" {
  description = "Second region for backups. ap-south-2 (Hyderabad) has to be enabled in the account first."
  type        = string
  default     = "ap-south-2"
}

variable "registry_region" {
  description = "Where infra/terraform/global created the image registry."
  type        = string
  default     = "ap-south-1"
}

# ---------- Names ----------

variable "name" {
  description = "Prefix for names that must be unique. Use another one to build a second copy next to this one."
  type        = string
  default     = "agahani"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.name))
    error_message = "Use 3 to 21 lowercase letters, digits and hyphens, starting with a letter."
  }
}

variable "github_subject" {
  description = "How GitHub names this repository in its identity token. Same value as in global/."
  type        = string
  default     = "repo:GHOSTWALKER01A@183542906/agahani@1473018691"
}
