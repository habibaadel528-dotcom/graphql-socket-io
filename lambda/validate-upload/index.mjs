import { S3Client, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3"

const s3 = new S3Client({})
const MAX_SIZE = 5 * 1024 * 1024
const ALLOWED = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "video/mp4", "application/pdf"]

export const handler = async (event) => {
  for (const record of event.Records) {
    const Bucket = record.s3.bucket.name
    const Key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "))
    const head = await s3.send(new HeadObjectCommand({ Bucket, Key }))

    const tooBig = (head.ContentLength || 0) > MAX_SIZE
    const badType = !ALLOWED.includes(head.ContentType)

    if (tooBig || badType) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key }))
      console.log(`deleted ${Key} -> ${tooBig ? "too big" : "type " + head.ContentType}`)
    } else {
      console.log(`ok ${Key} (${head.ContentType}, ${head.ContentLength} bytes)`)
    }
  }
  return { statusCode: 200 }
}
