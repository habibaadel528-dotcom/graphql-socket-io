import { z } from "zod"
import { GF } from "../../common"
import { reactEnum } from "../../common/enum"

export const reactPostEvent = z.strictObject({
  postId: GF.id,
  type: z.enum(reactEnum).default(reactEnum.like)
})

export const postRoomEvent = z.strictObject({
  postId: GF.id
})

export { sendMessageSchema, typingSchema, seenSchema, checkOnlineSchema } from "../chat/chat.validation"
