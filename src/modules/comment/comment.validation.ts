import { z } from "zod"
import { GF } from "../../common"
import { languageEnum, reactEnum } from "../../common/enum"
import { reactField } from "../post/post.validation"

export let commentIdSchema = (lang: languageEnum) => z.object({
  params: z.object({
    commentId: GF.id
  })
})

export let createCommentSchema = (lang: languageEnum) => z.object({
  params: z.object({
    postId: GF.id
  }),
  body: z.strictObject({
    content: GF.content(1000),
    parentId: GF.id.optional()
  })
})

export let getPostCommentsSchema = (lang: languageEnum) => z.object({
  params: z.object({
    postId: GF.id
  }),
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let getRepliesSchema = (lang: languageEnum) => z.object({
  params: z.object({
    commentId: GF.id
  }),
  query: z.object({
    page: GF.page.optional(),
    limit: GF.limit.max(50).optional()
  })
})

export let updateCommentSchema = (lang: languageEnum) => z.object({
  params: z.object({
    commentId: GF.id
  }),
  body: z.strictObject({
    content: GF.content(1000)
  })
})

export let reactCommentSchema = (lang: languageEnum) => z.object({
  params: z.object({
    commentId: GF.id
  }),
  body: z.strictObject({
    type: reactField().default(reactEnum.like)
  }).default({ type: reactEnum.like })
})
