import { z } from "zod"
import { GF } from "../../common"
import { languageEnum } from "../../common/enum"

export let notificationIdSchema = (lang: languageEnum) => z.object({
  params: z.object({
    notificationId: GF.id
  })
})

export let getNotificationsSchema = (lang: languageEnum) => z.object({
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional(),
    unseenOnly: GF.stringBool.optional()
  })
})
