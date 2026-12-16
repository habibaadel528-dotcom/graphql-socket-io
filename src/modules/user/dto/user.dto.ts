import { z } from "zod"
import { updatePasswordSchema, updateProfileSchema } from "../user.validation"

export type updateProfileDTO = z.infer<ReturnType<typeof updateProfileSchema>>["body"]
export type updatePasswordDTO = z.infer<ReturnType<typeof updatePasswordSchema>>["body"]
