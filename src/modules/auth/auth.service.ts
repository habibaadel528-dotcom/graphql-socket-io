import { HydratedDocument, Types } from "mongoose"
import { JwtPayload } from "jsonwebtoken"
import { OAuth2Client } from "google-auth-library"
import { confirmEmailDTO, loginDTO, resetPasswordDTO, signUpDTO } from "./dto/signup.dto"
import { IUser } from "../../common/interface"
import { BadRequestException, ConflictException, NotFoundException, UnAuthorizedException } from "../../common/exceptions/application.exception"
import { userRepo, UserRepository } from "../../common/repository"
import { cacheService, CacheService } from "../../common/services"
import { createTokens, encrypting, getRevokeKey, myCompare, myHash } from "../../common/security"
import { eventsEnum, logoutEnum, providerEnum } from "../../common/enum"
import crypto from "node:crypto"
import { eventEmitter } from "../../common/events/email.events"
import { EventEmitter } from "node:events"
import { GOOGLE_CLIENT_ID, MAX_OTP_RETRIES, MAX_SEND_RETRIES, REFRESH_EX } from "../../config/config.service"

class AuthService {
  private readonly userRepo: UserRepository
  private readonly cacheService: CacheService
  private readonly eventEmitter: EventEmitter
  private readonly googleClient: OAuth2Client

  constructor() {
    this.userRepo = userRepo
    this.cacheService = cacheService
    this.eventEmitter = eventEmitter
    this.googleClient = new OAuth2Client(GOOGLE_CLIENT_ID)
  }

  getUserKey = (userId: string) => `user::${userId.toString()}`
  getUserSendKey = (userId: string) => `send::${this.getUserKey(userId)}`
  getUserOTPKey = (userId: string) => `OTP::${this.getUserKey(userId)}`
  getUserOTPForgetKey = (userId: string) => `OTP::forget::${this.getUserKey(userId)}`
  getUserOTPTriesKey = (userId: string) => `tries::${this.getUserOTPKey(userId)}`
  getUserOTPForgetTriesKey = (userId: string) => `tries::${this.getUserOTPForgetKey(userId)}`

  async createUser(data: signUpDTO, file: any) {
    let exists = await this.userRepo.findOne({ filter: { email: data.email } })
    if (exists) throw new ConflictException("This user already exists")
    let imagePath = ""

    let { confirmPassword, ...userData } = data
    let user = await this.userRepo.create({
      data: {
        ...userData,
        password: await myHash(data.password.trim()),
        phone: encrypting(data.phone),
        image: imagePath
      } as any
    })

    await this.createAndSendOtp({
      event: eventsEnum.signup,
      email: data.email,
      userId: user.id,
      key: this.getUserOTPKey(user.id)
    })

    return user || {}
  }

  async confirmEmail({ otp, email }: confirmEmailDTO) {
    let user = await this.userRepo.findOne({ filter: { email } }) as HydratedDocument<IUser> | null
    if (!user) throw new NotFoundException("user not found")
    if (user.confirmEmail) throw new ConflictException("email already confirmed")

    await this.checkOtp({
      userId: user._id,
      otp,
      otpKey: this.getUserOTPKey(user.id),
      triesKey: this.getUserOTPTriesKey(user.id)
    })

    await user.updateOne({ $set: { confirmEmail: true } })
    return {}
  }

  async resendConfirmEmail({ email }: { email: string }) {
    let user = await this.userRepo.findOne({ filter: { email } }) as HydratedDocument<IUser> | null
    if (!user) throw new NotFoundException("user not found")
    if (user.confirmEmail) throw new ConflictException("email already confirmed")

    await this.createAndSendOtp({
      event: eventsEnum.signup,
      email,
      userId: user.id,
      key: this.getUserOTPKey(user.id)
    })
    return {}
  }

  async login(where: loginDTO) {
    let { email, password } = where
    let user = await this.userRepo.findOne({ filter: { email } }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new UnAuthorizedException("invalid email or password")
    if (user.provider != providerEnum.system) throw new BadRequestException("this account uses google sign-in")

    let check = await myCompare({ plainText: password, hashedText: user.password })
    if (!check) throw new UnAuthorizedException("invalid email or password")

    if (!user.confirmEmail) throw new BadRequestException("please confirm your email first")

    return createTokens(user)
  }

  async refreshToken({ user, decoded }: { user: HydratedDocument<IUser>, decoded: JwtPayload }) {
    await this.revokeSession(decoded)
    return createTokens(user)
  }

  async logout({ user, decoded, flag }: { user: HydratedDocument<IUser>, decoded: JwtPayload, flag: logoutEnum }) {
    if (flag == logoutEnum.all) {
      await user.updateOne({ $set: { changedAt: Date.now() } })
    } else {
      await this.revokeSession(decoded)
    }
    return {}
  }

  async revokeSession(decoded: JwtPayload) {
    if (!decoded.jti || !decoded.sub) throw new UnAuthorizedException("invalid token")

    let ttl = (decoded.iat ?? Math.floor(Date.now() / 1000)) + REFRESH_EX - Math.floor(Date.now() / 1000)
    await this.cacheService.set({
      key: getRevokeKey(decoded.sub, decoded.jti),
      value: 1,
      ttl: ttl > 0 ? ttl : REFRESH_EX
    })
  }

  async forgetPassword({ email }: { email: string }) {
    let user = await this.userRepo.findOne({ filter: { email } }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new NotFoundException("user not found")
    if (user.provider != providerEnum.system) throw new BadRequestException("this account uses google sign-in")
    if (!user.confirmEmail) throw new BadRequestException("please confirm your email first")

    await this.createAndSendOtp({
      event: eventsEnum.forget,
      email,
      userId: user.id,
      key: this.getUserOTPForgetKey(user.id)
    })
    return {}
  }

  async resetPassword({ email, otp, password }: resetPasswordDTO) {
    let user = await this.userRepo.findOne({ filter: { email } }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new NotFoundException("user not found")

    await this.checkOtp({
      userId: user._id,
      otp,
      otpKey: this.getUserOTPForgetKey(user.id),
      triesKey: this.getUserOTPForgetTriesKey(user.id)
    })

    await user.updateOne({
      $set: {
        password: await myHash(password.trim()),
        changedAt: Date.now()
      }
    })
    return {}
  }

  async loginWithGoogle({ idToken }: { idToken: string }) {
    let payload
    try {
      let ticket = await this.googleClient.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID })
      payload = ticket.getPayload()
    } catch {
      throw new UnAuthorizedException("invalid google token")
    }

    if (!payload?.email || !payload.email_verified) {
      throw new BadRequestException("google account email is not verified")
    }

    let user = await this.userRepo.findOne({ filter: { email: payload.email } }) as HydratedDocument<IUser> | null

    if (user) {
      if (user.provider != providerEnum.google) {
        throw new ConflictException("this email is registered with password , please login normally")
      }
      return { status: 200, tokens: createTokens(user) }
    }

    let newUser = await this.userRepo.create({
      data: {
        firstName: payload.given_name || payload.name?.split(" ")[0] || "google",
        lastName: payload.family_name || payload.name?.split(" ")[1] || "user",
        email: payload.email,
        image: payload.picture || "",
        provider: providerEnum.google,
        confirmEmail: true
      } as any
    })

    return { status: 201, tokens: createTokens(newUser) }
  }

  async blockUser({ userId, otpKey, triesKey }: { userId: Types.ObjectId, otpKey: string, triesKey: string }) {
    let userOTPRetries = await this.cacheService.get({ key: triesKey })
    if (userOTPRetries && userOTPRetries >= MAX_OTP_RETRIES) {
      await this.cacheService.del({ keys: [otpKey] })
      throw new BadRequestException(`too many wrong tries , try again after ${Math.ceil(await this.cacheService.ttl({ key: triesKey }) / 60)} minutes`)
    }
  }

  async wrongOtpHandler(triesKey: string) {
    if (await this.cacheService.exists({ key: triesKey })) {
      await this.cacheService.incr({ key: triesKey })
    } else {
      await this.cacheService.set({ key: triesKey, value: 1, ttl: 600 })
    }
    throw new BadRequestException("Wrong otp")
  }

  async checkOtp({ userId, otp, otpKey, triesKey }: { userId: Types.ObjectId, otp: string, otpKey: string, triesKey: string }) {
    await this.blockUser({ userId, otpKey, triesKey })

    let redisOtp = await this.cacheService.get({ key: otpKey })
    if (!redisOtp) throw new BadRequestException("otp expired , please request a new one")

    if (redisOtp.toString() != otp) {
      return await this.wrongOtpHandler(triesKey)
    }

    await this.cacheService.del({ keys: [otpKey, triesKey] })
  }

  async createAndSendOtp({ event, email, userId, key }: {
    event: eventsEnum,
    email: string,
    userId: string,
    key: string
  }) {
    let sendKey = `${this.getUserSendKey(userId)}::${event}`
    let sendCount = await this.cacheService.incr({ key: sendKey })
    if (sendCount == 1) {
      await this.cacheService.set({ key: sendKey, value: 1, ttl: 10 * 60 })
    }
    if (sendCount > MAX_SEND_RETRIES) {
      throw new BadRequestException(`you reached the max number of emails , try again after ${Math.ceil(await this.cacheService.ttl({ key: sendKey }) / 60)} minutes`)
    }

    let otp = crypto.randomInt(100000, 1000000)
    await this.cacheService.set({
      key,
      value: otp,
      ttl: 5 * 60
    })
    this.eventEmitter.emit(event.toString(), { recipients: { to: email }, otp })
  }
}

export const authService = new AuthService()
