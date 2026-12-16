import { z } from "zod"
import { createPostSchema, updatePostSchema } from "../post.validation"

export type createPostDTO = z.infer<ReturnType<typeof createPostSchema>>["body"]
export type updatePostDTO = z.infer<ReturnType<typeof updatePostSchema>>["body"]
