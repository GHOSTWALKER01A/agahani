output "subnet_id" {
  value = aws_subnet.public.id
}

output "security_group_id" {
  value = aws_security_group.server.id
}

output "open_ports" {
  value = [for r in aws_vpc_security_group_ingress_rule.web : "${r.ip_protocol}/${r.from_port}"]
}
