import { s3Service } from "../services/s3.service"

export const withImageUrl = async <T extends Record<string, any>>(doc: T | null | undefined, field: string = "image"): Promise<T | null | undefined> => {
  if (!doc) return doc
  let plain: any = typeof (doc as any).toJSON == "function" ? (doc as any).toJSON() : { ...doc }
  if (plain[field]) plain[field] = await s3Service.toUrl(plain[field])
  return plain
}

export const withImageUrls = async <T extends Record<string, any>>(list: T[], field: string = "image") => {
  return await Promise.all(list.map((doc) => withImageUrl(doc, field)))
}
