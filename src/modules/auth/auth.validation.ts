import { z } from "zod"
import { GF } from "../../common"
import { languageEnum, logoutEnum } from "../../common/enum"

let loginBody = (lang:languageEnum) => z.strictObject({
  email: GF.email,
  password: GF.password
})

export let loginSchema = (lang:languageEnum)=> z.object({
  body: loginBody(lang)
})

let signupBody =(lang:languageEnum)=> loginBody(lang).safeExtend({
  confirmPassword: GF.password,
  phone: GF.phone,
  fullName:GF.fullName,
  gender:GF.gender,
  DOB:GF.DOB,
}).superRefine((data : any, ctx:z.RefinementCtx) => {
  if (data.confirmPassword !== data.password) {
    ctx.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "password don't match confirm password"
    })
  }

  if (data.fullName == "admin") {
    ctx.addIssue({
      code: "invalid_value",
      path: ["fullName"],
      message: "you add invalid value",
      values:[data.fullName]
    })
  }
})

export let signupSchema = (lang:languageEnum)=>z.object({
  body: signupBody(lang)
})

export let rotateTokenSchema =(lang:languageEnum)=> z.object({
  headers :GF.headers
})

export let confirmEmailSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    email: GF.email,
    otp: GF.otp
  })
})

export let resendOtpSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    email: GF.email
  })
})

export let logoutSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    flag: z.enum(logoutEnum, { error: "flag must be 0 (this device) or 1 (all devices)" }).default(logoutEnum.device)
  }).default({ flag: logoutEnum.device })
})

export let forgetPasswordSchema = resendOtpSchema

export let resetPasswordSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    email: GF.email,
    otp: GF.otp,
    password: GF.password,
    confirmPassword: GF.password
  }).refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "password don't match confirm password"
  })
})

export let googleSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    idToken: z.string().min(10, { error: "idToken is required" })
  })
})
