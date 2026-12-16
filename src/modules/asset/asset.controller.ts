import { NextFunction, Request, Response, Router } from "express"
import { Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { s3Service } from "../../common/services"
import { BadRequestException, NotFoundException } from "../../common/exceptions/application.exception"
import { IResponse, responseFormatter } from "../../common"

export const assetRouter = Router({ strict: true, caseSensitive: true })

const getKey = (req: Request): string => {
  let path = (req.params as any).path
  let key = Array.isArray(path) ? path.join("/") : String(path || "")
  if (!key || key.includes("..")) throw new BadRequestException("invalid asset path")
  return key
}

assetRouter.get("/presign/*path", responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let key = getKey(req)
    if (!await s3Service.exists(key)) throw new NotFoundException("asset not found")
    let url = await s3Service.createGetPresignedUrl({ key, download: req.query.download == "true" })
    return { status: 200, data: { url }, message: "done" }
  }
))

assetRouter.get("/*path", async (req: Request, res: Response, next: NextFunction) => {
  let key = getKey(req)
  let file
  try {
    file = await s3Service.getFile(key)
  } catch (error: any) {
    if (error?.name == "NoSuchKey" || error?.$metadata?.httpStatusCode == 404) throw new NotFoundException("asset not found")
    throw error
  }

  res.setHeader("Content-Type", file.ContentType || "application/octet-stream")
  if (file.ContentLength) res.setHeader("Content-Length", file.ContentLength)
  res.setHeader("Cache-Control", "private, max-age=300")
  if (req.query.download == "true") {
    res.setHeader("Content-Disposition", `attachment; filename="${key.split("/").pop()}"`)
  }
  await pipeline(file.Body as Readable, res)
})
