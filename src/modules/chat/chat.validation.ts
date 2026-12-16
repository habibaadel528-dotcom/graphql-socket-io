import { z } from "zod"
import { GF } from "../../common"

export const sendMessageSchema = z.strictObject({
  receiverId: GF.id,
  content: GF.content(2000)
})

export const typingSchema = z.strictObject({
  receiverId: GF.id,
  isTyping: z.boolean().default(true)
})

export const seenSchema = z.strictObject({
  userId: GF.id
})

export const checkOnlineSchema = z.strictObject({
  userIds: z.array(GF.id).min(1).max(100)
})

export const historySchema = z.object({
  params: z.object({ userId: GF.id }),
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export const conversationsSchema = z.object({
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export const sendMessageRestSchema = z.object({
  params: z.object({ userId: GF.id }),
  body: z.strictObject({ content: GF.content(2000) })
})

export const seenRestSchema = z.object({
  params: z.object({ userId: GF.id })
})
