import type { NextFunction, Request, Response } from "express"
import { IError } from "../interface"

export default (err: IError, req: Request, res: Response, next: NextFunction): Response => {
  if (err.name == "MulterError") {
    err.status = 400
  }
  return res.status(err.status ?? 500).json({
    message: err.message,
    ...(err.cause ? {cause : err.cause } : {}),
    stack: err.stack,
  })
}
