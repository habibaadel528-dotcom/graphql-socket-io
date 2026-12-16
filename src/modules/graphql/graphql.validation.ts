import { z } from "zod"
import { GF } from "../../common"

const pagination = z.object({
  page: z.number().int().min(1, { error: "page must be 1 or more" }).default(1),
  limit: z.number().int().min(1, { error: "limit must be 1 or more" }).max(50, { error: "limit must be at most 50" }).default(10)
}).default({ page: 1, limit: 10 })

export const paginationArgs = z.object({ pagination: pagination.nullish().transform((v) => v ?? { page: 1, limit: 10 }) })

export const idArgs = z.object({ id: GF.id })

export const userIdArgs = z.object({ userId: GF.id })

export const postCommentsArgs = paginationArgs.extend({ postId: GF.id })

export const messagesArgs = paginationArgs.extend({ userId: GF.id })

export const searchArgs = paginationArgs.extend({ q: z.string().trim().min(1, { error: "q is required" }).max(50) })

export const updateProfileArgs = z.object({
  input: z.strictObject({
    fullName: GF.fullName.optional(),
    bio: GF.bio.optional(),
    phone: GF.phone.optional(),
    gender: z.enum(["MALE", "FEMALE"]).optional(),
    DOB: GF.DOB.optional()
  }).refine((data) => Object.values(data).some((v) => v !== undefined && v !== null), { message: "send at least one field to update" })
})

const availability = z.enum(["PUBLIC", "FRIENDS", "ONLY_ME"])

export const createPostArgs = z.object({
  input: z.strictObject({
    content: GF.content(2000),
    availability: availability.default("PUBLIC")
  })
})

export const updatePostArgs = z.object({
  id: GF.id,
  input: z.strictObject({
    content: GF.content(2000).optional(),
    availability: availability.optional()
  }).refine((data) => data.content !== undefined || data.availability !== undefined, { message: "send content or availability" })
})

export const reactArgs = z.object({
  postId: GF.id,
  type: z.enum(["LIKE", "LOVE", "HAHA", "WOW", "SAD", "ANGRY"]).default("LIKE")
})

export const createCommentArgs = z.object({
  input: z.strictObject({
    postId: GF.id,
    content: GF.content(1000),
    parentId: GF.id.nullish()
  })
})

export const sendMessageArgs = z.object({
  input: z.strictObject({
    receiverId: GF.id,
    content: GF.content(2000)
  })
})
