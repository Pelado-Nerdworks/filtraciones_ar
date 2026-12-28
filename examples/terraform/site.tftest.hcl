mock_provider "aws" {}
variables {
  region     = "us-east-2"
  project_id = "000000000000"
}
run "private_site" {
  command = plan
  assert {
    condition     = alltrue([aws_s3_bucket_public_access_block.site.block_public_acls, aws_s3_bucket_public_access_block.site.ignore_public_acls, aws_s3_bucket_public_access_block.site.block_public_policy, aws_s3_bucket_public_access_block.site.restrict_public_buckets, !aws_s3_bucket.site.force_destroy])
    error_message = "El almacenamiento debe quedar privado y sin borrado forzado."
  }
}
run "reject_bad_id" {
  command = plan
  variables {
    project_id = "invalid"
  }
  expect_failures = [var.project_id]
}
