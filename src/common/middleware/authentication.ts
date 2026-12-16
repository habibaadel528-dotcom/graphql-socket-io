import type { NextFunction, Request, Response } from "express"
import { roleEnum, tokenTypesEnum } from "../enum"
import { decodeToken } from "../security/token"
import { UnAuthorizedException } from "../exceptions/application.exception"

export const authentication = (tokenType: tokenTypesEnum = tokenTypesEnum.access) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    let { user, decoded } = await decodeToken({ authorization: req.headers.authorization, tokenType })
    req.user = user
    req.decoded = decoded
    return next()
  }
}

export const authorization = (roles: roleEnum[] = [roleEnum.user]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new UnAuthorizedException("you are not allowed to access this endpoint")
    }
    return next()
  }
}
