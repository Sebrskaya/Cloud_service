# Создание бакета
resource "aws_s3_bucket" "example-bucket" {
    bucket = "my-new-test-buckettt"
    force_destroy = true
    region = "ru-msk"
}
# Создание объектов
resource "aws_s3_object" "object-one" {
  bucket = aws_s3_bucket.example-bucket.bucket
  key    = "object-one"
  source = "docs/picture.png"
  acl = "private"
  etag = filemd5("docs/picture.png")
}
resource "aws_s3_object" "object-two" {
  bucket = aws_s3_bucket.example-bucket.bucket
  key    = "tmp/object-two"
  source = "docs/video.mp4"
  acl = "private"
  source_hash = filemd5("docs/video.mp4")
}
