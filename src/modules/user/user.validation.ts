import { z } from "zod"
import { GF } from "../../common"
import { languageEnum } from "../../common/enum"

export let userIdSchema = (lang: languageEnum) => z.object({
  params: z.object({
    userId: GF.id
  })
})

export let updateProfileSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    fullName: GF.fullName.optional(),
    phone: GF.phone.optional(),
    gender: GF.gender.optional(),
    DOB: GF.DOB.optional(),
    bio: GF.bio.optional()
  }).refine((data) => Object.keys(data).length > 0, {
    message: "send at least one field to update"
  })
})

export let updatePasswordSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    oldPassword: GF.password,
    password: GF.password,
    confirmPassword: GF.password
  }).superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "password don't match confirm password" })
    }
    if (data.password === data.oldPassword) {
      ctx.addIssue({ code: "custom", path: ["password"], message: "new password must be different from the old one" })
    }
  })
})

export let privacySchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    isPrivate: z.boolean({ error: "isPrivate must be true or false" })
  })
})

export let searchSchema = (lang: languageEnum) => z.object({
  query: z.object({
    q: z.string().trim().min(1, { error: "q is required" }).max(50),
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let suggestionsSchema = (lang: languageEnum) => z.object({
  query: z.object({
    limit: GF.limit.max(50).optional()
  })
})

export let followListSchema = (lang: languageEnum) => z.object({
  params: z.object({
    userId: GF.id
  }),
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let presignImageSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    originalname: z.string().min(1).max(150),
    contentType: z.enum(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"], { error: "contentType must be an image type" })
  })
})

export let confirmImageSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    key: z.string().min(10)
  })
})

export let fcmTokenSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    token: z.string().min(20, { error: "invalid fcm token" })
  })
})
