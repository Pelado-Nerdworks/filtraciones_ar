terraform {
  required_version = ">= 1.11.4, < 2.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "region" {
  type = string
}

variable "project_id" {
  type = string
  validation {
    condition     = can(regex("^[0-9]{12}$", var.project_id))
    error_message = "Ingresá los doce dígitos del identificador del proyecto."
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.project_id]
}

resource "aws_s3_bucket" "site" {
  bucket_prefix = "registro-web-"
  force_destroy = false
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket" {
  value = aws_s3_bucket.site.id
}
