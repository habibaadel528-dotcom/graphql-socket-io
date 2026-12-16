import jwt, { JwtPayload, SignOptions } from "jsonwebtoken"
import { randomUUID } from "node:crypto"
import { HydratedDocument } from "mongoose"
import { ACCESS_EX, ADMIN_ACCESS_SECRET_KEY, ADMIN_REFRESH_SECRET_KEY, REFRESH_EX, USER_ACCESS_SECRET_KEY, USER_REFRESH_SECRET_KEY } from "../../config/config.service"
import { roleEnum, tokenTypesEnum } from "../enum"
import { IUser } from "../interface"
import { UnAuthorizedException } from "../exceptions/application.exception"
import { userRepo } from "../repository"
import { cacheService } from "../services"

export const getSignatures = (role: roleEnum) => {
  if (role == roleEnum.admin) {
    return { access: ADMIN_ACCESS_SECRET_KEY, refresh: ADMIN_REFRESH_SECRET_KEY }
  }
  return { access: USER_ACCESS_SECRET_KEY, refresh: USER_REFRESH_SECRET_KEY }
}

export const getRevokeKey = (userId: string, jti: string) => `revoke::user::${userId}::${jti}`

export const generateToken = ({ payload, secret, options }: { payload: object, secret: string, options?: SignOptions }): string => {
  return jwt.sign(payload, secret, options)
}

export const verifyToken = ({ token, secret }: { token: string, secret: string }): JwtPayload => {
  return jwt.verify(token, secret) as JwtPayload
}

export const createTokens = (user: HydratedDocument<IUser>) => {
  let jti = randomUUID()
  let signatures = getSignatures(user.role)
  let payload = { sub: user._id.toString(), role: user.role }

  let accessToken = generateToken({ payload, secret: signatures.access, options: { expiresIn: ACCESS_EX, jwtid: jti } })
  let refreshToken = generateToken({ payload, secret: signatures.refresh, options: { expiresIn: REFRESH_EX, jwtid: jti } })

  return { accessToken, refreshToken }
}

export const decodeToken = async ({ authorization, tokenType = tokenTypesEnum.access }: {
  authorization?: string | undefined,
  tokenType?: tokenTypesEnum
}): Promise<{ user: HydratedDocument<IUser>, decoded: JwtPayload }> => {
  if (!authorization) throw new UnAuthorizedException("missing authorization header")

  let [bearer, token] = authorization.split(" ")
  if (bearer != "Bearer" || !token) throw new UnAuthorizedException("invalid authorization format , use: Bearer <token>")

  let unverified = jwt.decode(token) as JwtPayload | null
  if (!unverified?.sub) throw new UnAuthorizedException("invalid token")

  let signatures = getSignatures(unverified.role)
  let decoded: JwtPayload
  try {
    decoded = verifyToken({
      token,
      secret: tokenType == tokenTypesEnum.access ? signatures.access : signatures.refresh
    })
  } catch (error: any) {
    throw new UnAuthorizedException(error.name == "TokenExpiredError" ? "token expired" : "invalid token")
  }

  if (decoded.jti && await cacheService.exists({ key: getRevokeKey(decoded.sub!, decoded.jti) })) {
    throw new UnAuthorizedException("this session has been revoked , please login again")
  }

  let user = await userRepo.findById({ id: decoded.sub }) as HydratedDocument<IUser> | null
  if (!user || user.deletedAt) throw new UnAuthorizedException("account not found")
  if (user.role != decoded.role) throw new UnAuthorizedException("invalid token")

  if (user.changedAt && decoded.iat && decoded.iat < Math.floor(user.changedAt / 1000)) {
    throw new UnAuthorizedException("credentials changed , please login again")
  }

  return { user, decoded }
}
