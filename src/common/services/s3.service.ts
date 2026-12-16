import { DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { randomUUID } from "node:crypto"
import { APP_NAME, AWS_ACCESS_KEY_ID, AWS_BUCKET_NAME, AWS_REGION, AWS_S3_ENDPOINT, AWS_SECRET_ACCESS_KEY, PRESIGNED_EXPIRES_IN } from "../../config/config.service"
import { BadRequestException } from "../exceptions/application.exception"

export class S3Service {
  private client: S3Client | null = null
  private readonly bucket: string = AWS_BUCKET_NAME

  private getClient(): S3Client {
    if (!AWS_BUCKET_NAME || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
      throw new BadRequestException("file uploads are not configured , add the AWS_* values in your .env file")
    }
    if (!this.client) {
      this.client = new S3Client({
        region: AWS_REGION,
        credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
        ...(AWS_S3_ENDPOINT ? { endpoint: AWS_S3_ENDPOINT, forcePathStyle: true } : {})
      })
    }
    return this.client
  }

  createKey({ path, originalname }: { path: string, originalname: string }): string {
    let safeName = originalname.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60)
    return `${APP_NAME}/${path}/${randomUUID()}_${safeName}`
  }

  isOwnKey(key: string, userId: string): boolean {
    return key.startsWith(`${APP_NAME}/users/${userId}/`)
  }

  async uploadFile({ file, path }: { file: Express.Multer.File, path: string }): Promise<string> {
    let key = this.createKey({ path, originalname: file.originalname })
    await this.getClient().send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype
    }))
    return key
  }

  async uploadFiles({ files, path }: { files: Express.Multer.File[], path: string }): Promise<string[]> {
    return await Promise.all(files.map((file) => this.uploadFile({ file, path })))
  }

  async getFile(key: string) {
    return await this.getClient().send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.getClient().send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }))
      return true
    } catch (error: any) {
      if (error?.$metadata?.httpStatusCode == 404 || error?.name == "NotFound") return false
      throw error
    }
  }

  async deleteFile(key: string) {
    return await this.getClient().send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }

  async deleteFiles(keys: string[]) {
    if (!keys.length) return
    return await this.getClient().send(new DeleteObjectsCommand({
      Bucket: this.bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true }
    }))
  }

  async deleteFolder(prefix: string) {
    let list = await this.getClient().send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: `${APP_NAME}/${prefix}` }))
    let keys = (list.Contents || []).map((obj) => obj.Key!).filter(Boolean)
    await this.deleteFiles(keys)
    return keys.length
  }

  async createUploadPresignedUrl({ path, originalname, contentType, expiresIn = PRESIGNED_EXPIRES_IN }: {
    path: string, originalname: string, contentType: string, expiresIn?: number
  }) {
    let key = this.createKey({ path, originalname })
    let url = await getSignedUrl(this.getClient(), new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType
    }), { expiresIn })
    return { url, key, expiresIn }
  }

  async createGetPresignedUrl({ key, download = false, expiresIn = PRESIGNED_EXPIRES_IN }: {
    key: string, download?: boolean, expiresIn?: number
  }): Promise<string> {
    return await getSignedUrl(this.getClient(), new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ...(download ? { ResponseContentDisposition: `attachment; filename="${key.split("/").pop()}"` } : {})
    }), { expiresIn })
  }

  async toUrl(key?: string | null): Promise<string | null> {
    if (!key) return null
    if (key.startsWith("http")) return key
    try {
      return await this.createGetPresignedUrl({ key })
    } catch {
      return null
    }
  }
}

export const s3Service = new S3Service()
