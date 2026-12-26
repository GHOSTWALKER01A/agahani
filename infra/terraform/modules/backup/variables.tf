variable "name" {
  type = string
}

variable "account_id" {
  type = string
}

variable "copy_to_dr" {
  description = "Keep a copy of every dump in the region of the aws.dr provider."
  type        = bool
}

variable "lock_days" {
  description = "Nobody without a special permission can delete a dump before this."
  type        = number
  default     = 7
}

variable "keep_hourly_days" {
  type    = number
  default = 8

  validation {
    condition     = var.keep_hourly_days > var.lock_days
    error_message = "Dumps cannot expire before their lock ends. Use more than lock_days."
  }
}

variable "keep_daily_days" {
  description = "Dumps hold personal data. The DPDP retention notice must give the same number."
  type        = number
  default     = 35

  validation {
    condition     = var.keep_daily_days >= var.keep_hourly_days
    error_message = "Daily dumps must be kept at least as long as hourly ones."
  }
}
