resource "aws_vpc" "this" {
  cidr_block           = var.cidr
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = var.name }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = var.name }
}

# The server has an Elastic IP, so new machines in this subnet do not get a public address by themselves.
resource "aws_subnet" "public" {
  vpc_id            = aws_vpc.this.id
  cidr_block        = cidrsubnet(var.cidr, 8, 1)
  availability_zone = var.availability_zone
  tags              = { Name = "${var.name}-public" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-public" }

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# The VPC's default group allows traffic between its members. Leave it empty so nothing uses it by accident.
resource "aws_default_security_group" "unused" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-default-unused" }
}

resource "aws_security_group" "server" {
  name        = "${var.name}-server"
  description = "Website traffic only. Administrators use Systems Manager, so SSH stays closed."
  vpc_id      = aws_vpc.this.id
  tags        = { Name = "${var.name}-server" }
}

locals {
  open_ports = {
    http  = { protocol = "tcp", port = 80, description = "HTTP: redirects to HTTPS and certificate checks" }
    https = { protocol = "tcp", port = 443, description = "HTTPS" }
    http3 = { protocol = "udp", port = 443, description = "HTTP/3" }
  }
}

resource "aws_vpc_security_group_ingress_rule" "web" {
  for_each = local.open_ports

  security_group_id = aws_security_group.server.id
  description       = each.value.description
  ip_protocol       = each.value.protocol
  from_port         = each.value.port
  to_port           = each.value.port
  #trivy:ignore:AVD-AWS-0107 a public website has to accept visitors from anywhere
  cidr_ipv4 = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.server.id
  description       = "Supabase, AWS, SMTP, Twilio, Google and others have no fixed addresses"
  ip_protocol       = "-1"
  #trivy:ignore:AVD-AWS-0104 see the description
  cidr_ipv4 = "0.0.0.0/0"
}
