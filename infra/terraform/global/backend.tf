# terraform init -backend-config=../backend.hcl
terraform {
  backend "s3" {
    key          = "global/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
