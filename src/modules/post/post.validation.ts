import { z } from "zod"
import { GF } from "../../common"
import { availabilityEnum, languageEnum, reactEnum } from "../../common/enum"

const toNumber = (v: unknown) => (v === undefined || v === "" ? undefined : Number(v))
const toArray = (v: unknown) => (v === undefined || v === "" ? undefined : Array.isArray(v) ? v : [v])

export const availabilityField = () => z.preprocess(toNumber, z.enum(availabilityEnum, { error: "availability must be 0 (public) , 1 (friends) or 2 (only me)" }))
export const reactField = () => z.preprocess(toNumber, z.enum(reactEnum, { error: "type must be 0 like , 1 love , 2 haha , 3 wow , 4 sad , 5 angry" }))

export let postIdSchema = (lang: languageEnum) => z.object({
  params: z.object({
    postId: GF.id
  })
})

export let createPostSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    content: GF.content(2000).optional(),
    availability: availabilityField().optional(),

    attachmentKeys: z.preprocess(toArray, z.array(z.string().min(1)).max(10)).optional()
  })
})

export let updatePostSchema = (lang: languageEnum) => z.object({
  params: z.object({
    postId: GF.id
  }),
  body: z.strictObject({
    content: GF.content(2000).optional(),
    availability: availabilityField().optional(),
    removeAttachments: z.preprocess(toArray, z.array(z.string().min(1))).optional(),
    attachmentKeys: z.preprocess(toArray, z.array(z.string().min(1)).max(10)).optional()
  })
})

export let getPostsSchema = (lang: languageEnum) => z.object({
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let reactSchema = (lang: languageEnum) => z.object({
  params: z.object({
    postId: GF.id
  }),
  body: z.strictObject({
    type: reactField().default(reactEnum.like)
  }).default({ type: reactEnum.like })
})

export let presignAttachmentSchema = (lang: languageEnum) => z.object({
  body: z.strictObject({
    originalname: z.string().min(1).max(150),
    contentType: z.string().regex(/^(image|video)\/[a-z0-9.+-]+$|^application\/pdf$/, { error: "contentType must be an image , a video or a pdf" })
  })
})
