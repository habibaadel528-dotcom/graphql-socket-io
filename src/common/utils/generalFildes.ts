import { z } from "zod"
import { isValidObjectId } from "mongoose"
import { genderEnum } from "../enum/gender.enum.js"

const GF = {
  email: z.email({ error: "invalid email , example: name@test.com" }),

  password: z.string()
    .min(5, { error: "password must be at least 5 characters" })
    .max(20, { error: "password must be at most 20 characters" }),

  phone: z.string().regex(/^01[0125]\d{8}$/, { error: "invalid phone number , example: 01012345678" }),

  fullName: z.string().regex(/^[A-Za-z]{3,20}\s[A-Za-z]{3,20}$/, { error: "full name must be like: Nada Ayman" }),

  gender: z.enum(genderEnum, { error: "gender must be 0 (male) or 1 (female)" }),

  DOB: z.iso.date({ error: "date of birth must be like: 2000-01-31" }),

  otp: z.string().regex(/^\d{6}$/, { error: "otp must be 6 digits" }),

  bio: z.string().trim().max(200, { error: "bio must be at most 200 characters" }),

  content: (max: number = 2000) => z.string().trim()
    .min(1, { error: "content is required" })
    .max(max, { error: `content must be at most ${max} characters` }),

  page: z.coerce.number().int().min(1, { error: "page must be 1 or more" }),
  limit: z.coerce.number().int().min(1, { error: "limit must be 1 or more" }),

  id: z.string().refine((value) => isValidObjectId(value) && value.length == 24, { error: "invalid id" }),

  headers: z.object({
    authorization: z.string().startsWith("Bearer ", { error: "authorization must be: Bearer <token>" })
  }),

  stringBool: z.stringbool({ truthy: ["true"], falsy: ["false"], error: "value must be true or false" })
}

export default GF
