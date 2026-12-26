# Only if the domain is in Route 53. Otherwise create the records from the dns_records output by hand.
resource "aws_route53_record" "site" {
  for_each = var.route53_zone_id == null ? toset([]) : toset(local.hostnames)

  zone_id = var.route53_zone_id
  name    = each.key
  type    = "A"
  ttl     = 300
  records = [module.server.public_ip]
}

locals {
  hostnames = [var.web_domain, "www.${var.web_domain}", var.dashboard_domain]
}
