import { NextFunction, Request, Response, Router } from "express"
import { authService as as } from "./auth.service"
import { IResponse, responseFormatter } from "../../common"
import * as av from "./auth.validation"
import { validator, authentication } from "../../common/"
import { tokenTypesEnum } from "../../common/enum"

export const authRouter = Router({
  strict: true, caseSensitive: true
})

authRouter.post("/signup", validator(av.signupSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.createUser(req.validate.body, null)
    return {
      status: 201,
      data,
      message: "user created , check your email for the otp"
    }
  }
))

authRouter.patch("/confirm-email", validator(av.confirmEmailSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.confirmEmail(req.validate.body)
    return { status: 200, data, message: "email confirmed" }
  }
))

authRouter.post("/resend-confirm-email", validator(av.resendOtpSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.resendConfirmEmail(req.validate.body)
    return { status: 200, data, message: "otp sent" }
  }
))

authRouter.post("/login", validator(av.loginSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.login(req.validate.body)
    return { status: 200, data, message: "logged in" }
  }
))

authRouter.post("/refresh-token", authentication(tokenTypesEnum.refresh), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.refreshToken({ user: req.user!, decoded: req.decoded! })
    return { status: 200, data, message: "token refreshed" }
  }
))

authRouter.post("/logout", authentication(), validator(av.logoutSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.logout({ user: req.user!, decoded: req.decoded!, flag: req.validate.body.flag })
    return { status: 200, data, message: "logged out" }
  }
))

authRouter.post("/forget-password", validator(av.forgetPasswordSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.forgetPassword(req.validate.body)
    return { status: 200, data, message: "otp sent to your email" }
  }
))

authRouter.patch("/reset-password", validator(av.resetPasswordSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await as.resetPassword(req.validate.body)
    return { status: 200, data, message: "password changed , please login again" }
  }
))

authRouter.post("/signup/gmail", validator(av.googleSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let { status, tokens } = await as.loginWithGoogle(req.validate.body)
    return { status, data: tokens, message: status == 201 ? "user created" : "logged in" }
  }
))
