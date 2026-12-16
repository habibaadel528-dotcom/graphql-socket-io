import multer from "multer"
import type { Request } from "express"
import { BadRequestException } from "../exceptions/application.exception"
import { fileValidation } from "../utils/fileValidation"

export const cloudUpload = ({
  validation = fileValidation.image,
  maxSizeMB = 5
}: { validation?: string[], maxSizeMB?: number } = {}) => {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
    fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
      if (!validation.includes(file.mimetype)) {
        return cb(new BadRequestException(`invalid file type , allowed: ${validation.join(", ")}`))
      }
      cb(null, true)
    }
  })
}
