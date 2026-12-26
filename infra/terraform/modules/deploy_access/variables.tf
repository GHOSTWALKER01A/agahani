variable "name" {
  type = string
}

variable "environment" {
  description = "The GitHub environment with the approval, and the value of the server's agahani-env tag."
  type        = string
}

variable "region" {
  type = string
}

variable "registry_region" {
  type = string
}

variable "account_id" {
  type = string
}

variable "github_subject" {
  description = "Start of the subject in GitHub's identity token, up to the repository."
  type        = string
}

variable "image_prefix" {
  type = string
}

variable "timeout_seconds" {
  description = "Longest time one release may take."
  type        = number
  default     = 1500
}
