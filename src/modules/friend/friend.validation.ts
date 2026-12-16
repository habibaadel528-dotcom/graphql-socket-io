import { z } from "zod"
import { GF } from "../../common"
import { languageEnum } from "../../common/enum"

export let userIdSchema = (lang: languageEnum) => z.object({
  params: z.object({ userId: GF.id })
})

export let requestIdSchema = (lang: languageEnum) => z.object({
  params: z.object({ requestId: GF.id })
})

export let proceedRequestSchema = (lang: languageEnum) => z.object({
  params: z.object({ requestId: GF.id }),
  body: z.strictObject({
    action: z.enum(["accept", "reject"], { error: "action must be accept or reject" })
  })
})

export let getRequestsSchema = (lang: languageEnum) => z.object({
  query: z.object({
    type: z.enum(["received", "sent"]).default("received"),
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let listSchema = (lang: languageEnum) => z.object({
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})
