import { z } from "zod"
import { createCommentSchema, updateCommentSchema } from "../comment.validation"

export type createCommentDTO = z.infer<ReturnType<typeof createCommentSchema>>["body"]
export type updateCommentDTO = z.infer<ReturnType<typeof updateCommentSchema>>["body"]
