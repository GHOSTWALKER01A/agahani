data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}

resource "aws_instance" "this" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [var.security_group_id]
  iam_instance_profile   = aws_iam_instance_profile.server.name

  disable_api_termination              = var.termination_protection
  instance_initiated_shutdown_behavior = "stop"
  user_data_base64                     = base64gzip(var.bootstrap_script)

  metadata_options {
    http_tokens = "required"
    # One hop: containers cannot reach the server's AWS credentials, and none of them needs to.
    http_put_response_hop_limit = 1
  }

  # Unlimited: a new server has no CPU credits. With "standard" it would run at 20% speed, and a release on it
  # can miss its health checks. It costs extra only after many hours of high load, and an alarm warns before that.
  dynamic "credit_specification" {
    for_each = startswith(var.instance_type, "t") ? [1] : []
    content {
      cpu_credits = "unlimited"
    }
  }

  maintenance_options {
    auto_recovery = "default"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = var.disk_size_gib
    encrypted   = true
    tags        = { Name = var.name }
  }

  tags = {
    Name          = var.name
    "agahani-env" = var.environment # the pipeline finds the server by this tag
  }

  # Without this, every new Ubuntu image would plan a new server. Replace it on purpose instead:
  #   terraform plan -replace=module.server.aws_instance.this
  lifecycle {
    ignore_changes = [ami, user_data_base64]
  }

  depends_on = [aws_iam_role_policy_attachment.ssm]
}

# Separate from the server, so a replacement keeps the address and DNS does not change.
resource "aws_eip" "this" {
  domain = "vpc"
  tags   = { Name = var.name }
}

resource "aws_eip_association" "this" {
  allocation_id = aws_eip.this.id
  instance_id   = aws_instance.this.id
}
